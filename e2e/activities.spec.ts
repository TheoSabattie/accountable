import { test, expect, today } from './fixtures';
import type { Page } from '@playwright/test';

async function logActivity(page: Page, type: 'Note' | 'Call' | 'Email', description: string, followUp?: string) {
  await page.getByRole('button', { name: 'Log activity' }).click();
  const drawer = page.getByRole('dialog', { name: 'Log activity' });
  await drawer.getByText(type, { exact: true }).click();
  await drawer.getByLabel('Description').fill(description);
  if (followUp) await drawer.getByLabel('Follow-up date').fill(followUp);
  await drawer.getByRole('button', { name: 'Save activity' }).click();
  await expect(drawer).toBeHidden();
}

const entries = (page: Page) => page.getByRole('region', { name: 'Timeline' }).locator('.entry-text');

test('log a note, call and email on a contact and a deal, newest first, shared with the main contact', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('link', { name: 'Hugo Silva' }).click();
  await logActivity(page, 'Note', 'Prefers email over calls');
  await logActivity(page, 'Call', 'Asked about volume pricing');
  await logActivity(page, 'Email', 'Sent the price list');
  await expect(entries(page).first()).toContainText('Sent the price list');
  await expect(entries(page).nth(1)).toContainText('Asked about volume pricing');
  await expect(entries(page).nth(2)).toContainText('Prefers email over calls');

  // On his deal: the activity also shows on his timeline.
  await page.getByRole('region', { name: 'Deals as main contact' }).getByRole('link', { name: /Sourcing tool/ }).click();
  await logActivity(page, 'Note', 'Needs sign-off from finance');
  await logActivity(page, 'Call', 'Walked through the tool');
  await logActivity(page, 'Email', 'Sent the sourcing tool brochure');
  await expect(entries(page).first()).toContainText('Sent the sourcing tool brochure');
  await expect(entries(page).nth(1)).toContainText('Walked through the tool');
  await expect(entries(page).nth(2)).toContainText('Needs sign-off from finance');

  // A stage change shows in both timelines.
  await page.getByRole('button', { name: 'Move to Qualified' }).click();
  await expect(entries(page).first()).toHaveText('Moved from New to Qualified');

  await page.getByRole('region', { name: 'Details' }).last().getByRole('link', { name: 'Hugo Silva' }).click();
  await expect(entries(page).first()).toHaveText('Moved from New to Qualified');
  await expect(entries(page).nth(1)).toContainText('Sent the sourcing tool brochure');
  await expect(page.getByRole('region', { name: 'Timeline' }).getByRole('link', { name: 'Sourcing tool' }).first()).toBeVisible();
});

test('edit and delete an activity; the stage changes have no menu', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('link', { name: 'Ana Petrova' }).click();
  await logActivity(page, 'Note', 'First draft');
  const timeline = page.getByRole('region', { name: 'Timeline' });
  const entry = timeline.locator('.entry').filter({ hasText: 'First draft' });
  await entry.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const drawer = page.getByRole('dialog', { name: 'Edit activity' });
  await drawer.getByLabel('Description').fill('Final wording');
  await drawer.getByRole('button', { name: 'Save activity' }).click();
  await expect(timeline.getByText('Final wording')).toBeVisible();
  await page.reload();
  await expect(timeline.getByText('Final wording')).toBeVisible();

  await timeline.locator('.entry').filter({ hasText: 'Final wording' }).getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const dialog = page.getByRole('dialog', { name: `Delete this note from ${today().shown}?` });
  await dialog.getByRole('button', { name: 'Delete activity' }).click();
  await expect(timeline.getByText('Final wording')).toHaveCount(0);

  await page.goto('/deals');
  await page.getByRole('link', { name: 'Orbit Analytics renewal 2026' }).click();
  const stageEntry = page.getByRole('region', { name: 'Timeline' }).locator('.entry').filter({ hasText: 'Moved from' }).first();
  await expect(stageEntry.getByRole('button', { name: 'More actions' })).toHaveCount(0);
});

test('a follow-up shows on the dashboard in the right group and leaves when marked done', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('link', { name: 'Ian Murphy' }).click();
  await logActivity(page, 'Call', 'Call back about the spa bookings', today().shown);
  const timeline = page.getByRole('region', { name: 'Timeline' });
  await expect(timeline.getByText(`Follow-up ${today().shown}`)).toBeVisible();

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click();
  const followUps = page.getByRole('region', { name: 'Follow-ups' });
  const todayGroup = followUps.getByRole('group', { name: /Today/ });
  await expect(todayGroup.getByText('Call back about the spa bookings')).toBeVisible();
  await expect(todayGroup.getByRole('heading')).toContainText('3');

  await todayGroup.getByRole('checkbox', { name: 'Mark “Call back about the spa bookings” done' }).check();
  await expect(followUps.getByText('Call back about the spa bookings')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Follow-ups' }).getByText('Call back about the spa bookings')).toHaveCount(0);

  // Still in the timeline, shown as done.
  await page.goto('/contacts');
  await page.getByRole('link', { name: 'Ian Murphy' }).click();
  await expect(page.getByText(`Follow-up ${today().shown}, done`)).toBeVisible();
});
