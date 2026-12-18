import { test, expect, today, apiGet, row } from './fixtures';
import type { Locator, Page } from '@playwright/test';

const column = (page: Page, stage: string) => page.locator(`section[data-stage="${stage}"]`);
const card = (page: Page, name: string) => page.locator('[data-deal-id]').filter({ hasText: name });
const cardNames = (page: Page, stage: string) => column(page, stage).locator('[data-deal-id] .card-name').allTextContents();

/**
 * Drags with the mouse in small steps, as dnd-kit needs, and drops above or
 * below the target. Returns where the "Drop here" slot was when released.
 */
async function drag(page: Page, from: Locator, to: Locator, where: 'above' | 'below' = 'above') {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  const startX = a.x + a.width / 2;
  const startY = a.y + 20;
  const endX = b.x + b.width / 2;
  const endY = where === 'above' ? b.y + 8 : b.y + b.height - 4;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 10, startY + 10, { steps: 3 });
  await page.mouse.move(endX, endY, { steps: 20 });
  const slot = page.getByTestId('drop-slot');
  await expect(slot).toBeVisible();
  await page.mouse.move(endX, endY + (where === 'above' ? -2 : 2), { steps: 3 });
  await page.waitForTimeout(150);
  // Sorting within a column moves cards with transforms, so count the cards
  // shown above the slot rather than its place in the page.
  const landing = await slot.evaluate((el) => {
    const middle = (e: Element) => {
      const r = e.getBoundingClientRect();
      return r.top + r.height / 2;
    };
    const cards = [...el.parentElement!.querySelectorAll('[data-deal-id]')];
    return {
      stage: el.closest('section')!.dataset.stage!,
      index: cards.filter((c) => middle(c) < middle(el)).length,
    };
  });
  await page.mouse.up();
  return landing;
}

test('drag a card to another column: stage, probability, totals, and it stays after a reload', async ({ page }) => {
  await page.goto('/pipeline');
  await expect(page.getByTestId('board-count')).toHaveText('18');
  const before = {
    proposal: await page.getByTestId('total-proposal').textContent(),
    expected: await page.getByTestId('board-expected').textContent(),
  };

  // Bluepeak loyalty app ($42,000, Proposal 40%) to Negotiation, above Summit Foods ERP.
  await drag(page, card(page, 'Bluepeak loyalty app'), card(page, 'Summit Foods ERP'), 'above');
  await expect(column(page, 'negotiation').getByText('Bluepeak loyalty app')).toBeVisible();
  // The totals change at once.
  await expect(page.getByTestId('total-proposal')).not.toHaveText(before.proposal!);
  await expect(page.getByTestId('total-proposal')).toHaveText('$76,000');
  // Expected revenue goes up by $42,000 × (70% − 40%) = $12,600.
  await expect(page.getByTestId('board-expected')).toHaveText('$161,260');
  expect(before.expected).toBe('$148,660');

  const names = await cardNames(page, 'negotiation');
  expect(names.indexOf('Bluepeak loyalty app')).toBe(names.indexOf('Summit Foods ERP') - 1);

  await page.reload();
  expect(await cardNames(page, 'negotiation')).toEqual(names);

  await page.goto('/deals');
  await expect(row(page, 'Bluepeak loyalty app')).toContainText('Negotiation');
  await expect(row(page, 'Bluepeak loyalty app')).toContainText('70%');
});

test('drag within a column, lower then higher: the card stays where it was dropped, after a reload too', async ({ page }) => {
  await page.goto('/pipeline');
  const start = await cardNames(page, 'new');
  expect(start.length).toBe(5);

  // Lower: the first card, dropped over the third one.
  const down = await drag(page, card(page, start[0]), card(page, start[2]), 'below');
  expect(down.stage).toBe('new');
  expect(down.index).toBeGreaterThan(0);
  await expect.poll(async () => (await cardNames(page, 'new')).indexOf(start[0])).toBe(down.index);

  // Higher: the last card, dropped over the second one.
  const before = await cardNames(page, 'new');
  const last = before[4];
  const up = await drag(page, card(page, last), card(page, before[1]), 'above');
  expect(up.index).toBeLessThan(4);
  await expect.poll(async () => (await cardNames(page, 'new')).indexOf(last)).toBe(up.index);
  const order = await cardNames(page, 'new');
  expect([...order].sort()).toEqual([...start].sort());

  await page.reload();
  await expect.poll(() => cardNames(page, 'new')).toEqual(order);
});

test('Won keeps a card where it was dropped: into it, and within it, after a reload too', async ({ page }) => {
  await page.goto('/pipeline');
  const start = await cardNames(page, 'won');
  // Into Won, above its third card.
  const into = await drag(page, card(page, 'Ardent Media renewal'), card(page, start[2]), 'above');
  expect(into).toEqual({ stage: 'won', index: 2 });
  await expect.poll(async () => (await cardNames(page, 'won')).indexOf('Ardent Media renewal')).toBe(2);

  // Within Won: its first card, dropped below the fourth.
  const before = await cardNames(page, 'won');
  const down = await drag(page, card(page, before[0]), card(page, before[3]), 'below');
  expect(down.stage).toBe('won');
  expect(down.index).toBeGreaterThan(0);
  await expect.poll(async () => (await cardNames(page, 'won')).indexOf(before[0])).toBe(down.index);
  const order = await cardNames(page, 'won');

  await page.reload();
  await expect.poll(() => cardNames(page, 'won')).toEqual(order);
});

test('drag to Won: close date today, contact becomes a customer, toast and timeline entry', async ({ page }) => {
  await page.goto('/pipeline');
  // Ardent Media renewal: Qualified, main contact Felix Wong (a lead).
  await drag(page, card(page, 'Ardent Media renewal'), column(page, 'won').locator('[data-deal-id]').first(), 'above');
  await expect(page.getByText(`Ardent Media renewal moved to Won. Close date set to ${today().shown}.`)).toBeVisible();
  await expect(page.getByText('Felix Wong is now a customer.')).toBeVisible();
  await expect(card(page, 'Ardent Media renewal')).toContainText(today().shown);
  await expect(column(page, 'won').locator('[data-deal-id]').first()).toContainText('Ardent Media renewal');

  await page.goto('/contacts');
  await expect(row(page, 'Felix Wong')).toContainText('Customer');
  await page.goto('/deals');
  await expect(row(page, 'Ardent Media renewal')).toContainText(today().shown);
  await row(page, 'Ardent Media renewal').getByRole('link', { name: 'Ardent Media renewal' }).click();
  await expect(page.getByRole('region', { name: 'Timeline' }).locator('.entry-text').first()).toHaveText(
    'Moved from Qualified to Won',
  );
});

test('drag to Lost', async ({ page }) => {
  await page.goto('/pipeline');
  await drag(page, card(page, 'Orbit Analytics API access'), column(page, 'lost').locator('[data-deal-id]').nth(1), 'above');
  await expect(page.getByText(`Orbit Analytics API access moved to Lost. Close date set to ${today().shown}.`)).toBeVisible();
  await expect.poll(() => cardNames(page, 'lost')).toContain('Orbit Analytics API access');
  const deals = await apiGet<{ name: string; stage: string; probability: number; close_date: string }[]>(page, '/deals');
  expect(deals.find((d) => d.name === 'Orbit Analytics API access')).toMatchObject({
    stage: 'lost',
    probability: 0,
    close_date: today().iso,
  });
});

test('a move that fails to save goes back, with a toast', async ({ page, problems }) => {
  await page.goto('/pipeline');
  await page.route('**/api/deals/*/move', (route) => route.fulfill({ status: 500, body: 'down' }));
  const before = await page.getByTestId('total-proposal').textContent();
  await drag(page, card(page, 'Bluepeak loyalty app'), card(page, 'Summit Foods ERP'), 'above');
  await expect(page.getByText('The move of Bluepeak loyalty app was not saved.')).toBeVisible();
  await expect(column(page, 'proposal').getByText('Bluepeak loyalty app')).toBeVisible();
  await expect(page.getByTestId('total-proposal')).toHaveText(before!);
  // The failed request is the one console error this test expects.
  const expected = problems.filter((p) => p.includes('500'));
  expect(expected.length).toBeGreaterThan(0);
  problems.splice(0, problems.length, ...problems.filter((p) => !p.includes('500')));
});

test('keyboard drag', async ({ page }) => {
  await page.goto('/pipeline');
  const moving = card(page, 'Pinecrest school bundle');
  await moving.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(column(page, 'proposal').getByText('Pinecrest school bundle')).toBeVisible();
  await page.reload();
  await expect(column(page, 'proposal').getByText('Pinecrest school bundle')).toBeVisible();
  const deals = await apiGet<{ name: string; stage: string; probability: number }[]>(page, '/deals');
  expect(deals.find((d) => d.name === 'Pinecrest school bundle')).toMatchObject({ stage: 'proposal', probability: 40 });

  // Enter opens the deal.
  await card(page, 'Pinecrest school bundle').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Pinecrest school bundle', level: 1 })).toBeVisible();
});

test('add a deal from a column: at that stage, at the top', async ({ page }) => {
  await page.goto('/pipeline');
  await page.getByRole('button', { name: 'Add a deal to Negotiation' }).click();
  const drawer = page.getByRole('dialog', { name: 'New deal' });
  await expect(drawer.getByLabel('Stage')).toHaveValue('negotiation');
  await expect(drawer.getByLabel('Probability')).toHaveValue('70');
  await drawer.getByLabel('Name').fill('Rush order');
  await drawer.getByLabel('Value').fill('5000');
  await drawer.getByRole('button', { name: 'Save deal' }).click();
  await expect(column(page, 'negotiation').locator('[data-deal-id]').first()).toContainText('Rush order');
  await expect(page.getByTestId('board-count')).toHaveText('19');
});

test('late cards stand out, Won shows 5 then the rest, and search filters the board', async ({ page }) => {
  await page.goto('/pipeline');
  await expect(page.getByTestId('board-late')).toHaveText('4');
  await expect(card(page, 'Northgate Logistics quote').getByText('Late')).toBeVisible();
  await expect(card(page, 'Summit Foods ERP').getByText('Late')).toHaveCount(0);

  await expect(column(page, 'won').locator('[data-deal-id]')).toHaveCount(5);
  await column(page, 'won').getByRole('button', { name: /Show 15 more/ }).click();
  await expect(column(page, 'won').locator('[data-deal-id]')).toHaveCount(20);

  await page.getByRole('searchbox', { name: 'Search deals' }).fill('kestrel');
  await expect(page.locator('[data-deal-id]')).toHaveCount(5);
  await page.getByRole('searchbox', { name: 'Search deals' }).fill('felix');
  await expect(page.locator('[data-deal-id]')).toHaveCount(1);
});
