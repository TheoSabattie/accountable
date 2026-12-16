import { test, expect, row, apiGet } from './fixtures';

test('organization: delete everything linked to it', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Delete Kestrel Bank' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Kestrel Bank?' });
  const confirm = dialog.getByRole('button', { name: 'Delete organization' });
  await expect(dialog).toContainText('Its 4 contacts, its 5 deals and their');
  await expect(confirm).toBeDisabled();
  await dialog.getByText('Delete Kestrel Bank and everything linked to it').click();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page.getByText('Kestrel Bank deleted')).toBeVisible();
  await expect(row(page, 'Kestrel Bank')).toHaveCount(0);

  await page.goto('/contacts');
  await expect(page.getByText('36 contacts')).toBeVisible();
  for (const name of ['Priya Raman', 'Tom Becker', 'Laura Chen', 'Sam Whitlock']) await expect(row(page, name)).toHaveCount(0);
  await page.goto('/deals');
  await expect(page.getByText('40 deals')).toBeVisible();
  await expect(row(page, 'Kestrel')).toHaveCount(0);
});

test('organization: delete only the organization', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Delete Summit Foods' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Summit Foods?' });
  await dialog.getByText('Delete only Summit Foods').click();
  await dialog.getByRole('button', { name: 'Delete organization' }).click();
  await expect(row(page, 'Summit Foods')).toHaveCount(0);

  await page.goto('/contacts');
  await expect(page.getByText('40 contacts')).toBeVisible();
  await expect(row(page, 'Gareth Lewis')).not.toContainText('Summit Foods');
  await page.goto('/deals');
  await expect(page.getByText('45 deals')).toBeVisible();
  await row(page, 'Summit Foods ERP').getByRole('link', { name: 'Summit Foods ERP' }).click();
  await expect(page.getByRole('heading', { name: 'Summit Foods ERP' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Details' }).getByText('None').first()).toBeVisible();
});

test('contact: delete their deals too', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Delete Victor Hale' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Victor Hale?' });
  const confirm = dialog.getByRole('button', { name: 'Delete contact' });
  await expect(dialog).toContainText('Victor Hale is the main contact of 2 deals.');
  await expect(confirm).toBeDisabled();
  await dialog.getByText('Also delete their 2 deals').click();
  await confirm.click();
  await expect(row(page, 'Victor Hale')).toHaveCount(0);

  await page.goto('/deals');
  await expect(page.getByText('43 deals')).toBeVisible();
  await expect(row(page, 'Northgate Logistics quote')).toHaveCount(0);
  await expect(row(page, 'Northgate driver app')).toHaveCount(0);
});

test('contact: keep their deals, with no main contact', async ({ page }) => {
  await page.goto('/contacts');
  await row(page, 'Gareth Lewis').getByRole('link', { name: 'Gareth Lewis' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Gareth Lewis?' });
  await dialog.getByText('Keep their 3 deals').click();
  await dialog.getByRole('button', { name: 'Delete contact' }).click();
  // Back to the table with a toast.
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(page.getByText('Gareth Lewis deleted')).toBeVisible();
  await expect(row(page, 'Gareth Lewis')).toHaveCount(0);

  await page.goto('/deals');
  await expect(page.getByText('45 deals')).toBeVisible();
  for (const name of ['Summit Foods ERP', 'Summit Foods traceability', 'Summit Foods warehouse scanners']) {
    await expect(row(page, name)).toBeVisible();
    await expect(row(page, name)).not.toContainText('Gareth');
  }
});

test('a contact given a deal while its delete dialog is open: the dialog stays and asks again', async ({ page, problems }) => {
  const contacts = await apiGet<{ id: number; name: string }[]>(page, '/contacts');
  const deals = await apiGet<{ contact_id: number | null }[]>(page, '/deals');
  const free = contacts.find((c) => !deals.some((d) => d.contact_id === c.id))!;
  await page.goto('/contacts');
  await page.getByRole('button', { name: `Delete ${free.name}` }).click();
  const dialog = page.getByRole('dialog', { name: `Delete ${free.name}?` });
  const confirm = dialog.getByRole('button', { name: 'Delete contact' });
  await expect(confirm).toBeEnabled();

  // Meanwhile, the contact gets a deal.
  const created = await page.request.post('/api/deals', {
    data: { name: 'Late deal', stage: 'new', value_cents: 100, contact_id: free.id },
  });
  expect(created.ok()).toBeTruthy();

  await confirm.click();
  await expect(page.getByText('Its linked records changed. Check them and try again.')).toBeVisible();
  await expect(dialog).toContainText('1 deal');
  await expect(confirm).toBeDisabled();
  await dialog.getByText('Keep their 1 deal').click();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page.getByText(`${free.name} deleted`)).toBeVisible();
  // The refused delete is the one console error this test expects.
  problems.splice(0, problems.length, ...problems.filter((p) => !p.includes('422')));
});

test('a record deleted elsewhere while its delete dialog is open says it no longer exists', async ({ page, problems }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Delete Summit Foods' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Summit Foods?' });
  await dialog.getByText('Delete only Summit Foods').click();
  const organizations = await apiGet<{ id: number; name: string }[]>(page, '/organizations');
  const id = organizations.find((o) => o.name === 'Summit Foods')!.id;
  expect((await page.request.delete(`/api/organizations/${id}?mode=keep`)).ok()).toBeTruthy();

  await dialog.getByRole('button', { name: 'Delete organization' }).click();
  await expect(page.getByText('This record no longer exists.')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  problems.splice(0, problems.length, ...problems.filter((p) => !p.includes('404')));
});
