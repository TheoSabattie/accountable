import { test, expect, row } from './fixtures';

const DATE = /^\d{4}\/\d{2}\/\d{2}$/;
const MONEY = /^\$\d{1,3}(,\d{3})*(\.\d{2})?$/;

test('dates read YYYY/MM/DD and amounts $12,500 everywhere', async ({ page }) => {
  // Tables.
  await page.goto('/deals');
  // allTextContents doesn't wait: let the table load first.
  await expect(row(page, 'Summit Foods ERP')).toBeVisible();
  const cells = await row(page, 'Summit Foods ERP').getByRole('cell').allTextContents();
  expect(cells[4]).toMatch(MONEY);
  expect(cells[6]).toMatch(MONEY);
  expect(cells[7]).toMatch(DATE);

  // Cards.
  await page.goto('/pipeline');
  const card = page.locator('[data-deal-id]').filter({ hasText: 'Summit Foods ERP' });
  await expect(card.locator('.card-value')).toHaveText('$48,000');
  await expect(card.locator('.card-date')).toHaveText(DATE);
  await expect(page.getByTestId('board-value')).toHaveText(MONEY);

  // Record page and timeline.
  await card.click();
  await expect(page.locator('.summary-strip .figure-value').first()).toHaveText('$48,000');
  await expect(page.locator('.timeline time').first()).toHaveText(/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}$/);

  // Form.
  await page.getByRole('button', { name: 'Edit' }).click();
  const drawer = page.getByRole('dialog', { name: 'Edit deal' });
  await expect(drawer.getByLabel('Value')).toHaveValue('48,000');
  await expect(drawer.getByLabel('Close date')).toHaveValue(DATE);
  await drawer.getByRole('button', { name: 'Cancel' }).click();

  // Dashboard and chart tooltip.
  await page.goto('/');
  await expect(page.getByTestId('hero-expected')).toHaveText(MONEY);
  for (const date of await page.locator('.follow-up-date').allTextContents()) expect(date).toMatch(DATE);
  const box = (await page.locator('.revenue-chart').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('.chart-tooltip-month')).toHaveText(/^\d{4}\/\d{2}/);
  await expect(page.locator('.chart-tooltip-value')).toHaveText(MONEY);
});

test('typing 12 500,50 in the value field saves $12,500.50', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('button', { name: 'New deal' }).click();
  const drawer = page.getByRole('dialog', { name: 'New deal' });
  await drawer.getByLabel('Name').fill('Format check');
  await drawer.getByLabel('Value').fill('12 500,50');
  await drawer.getByLabel('Name').click();
  await expect(drawer.getByLabel('Value')).toHaveValue('12,500.50');
  // A date picked in the calendar reads the same as a typed one.
  await drawer.getByRole('button', { name: 'Choose a date' }).click();
  await drawer.locator('.rdp-day_button').filter({ hasText: /^15$/ }).first().click();
  await expect(drawer.getByLabel('Close date')).toHaveValue(/^\d{4}\/\d{2}\/15$/);
  await drawer.getByRole('button', { name: 'Save deal' }).click();
  await expect(row(page, 'Format check')).toContainText('$12,500.50');
  await page.reload();
  await expect(row(page, 'Format check')).toContainText('$12,500.50');
});
