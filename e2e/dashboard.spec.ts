import { test, expect, apiGet, today } from './fixtures';
import type { Page } from '@playwright/test';

type Dashboard = {
  hero: Record<string, number>;
  months: { month: string; won_cents: number; won_count: number }[];
};

const money = (cents: number) => `$${Math.round(cents / 100).toLocaleString('en-US')}`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

async function heroFigures(page: Page) {
  return {
    expected: await page.getByTestId('hero-expected').textContent(),
    open: await page.getByTestId('hero-open').textContent(),
    month: await page.getByTestId('hero-month').textContent(),
    won12: await page.getByTestId('hero-won12').textContent(),
    winRate: await page.getByTestId('hero-winrate').textContent(),
  };
}

test('the charts render and the figures match the API', async ({ page }) => {
  await page.goto('/');
  const data = await apiGet<Dashboard>(page, '/dashboard');

  await expect(page.getByRole('img', { name: /Line chart of the revenue won/ }).locator('.recharts-area-curve')).toBeVisible();
  await expect(page.getByRole('img', { name: /Bar chart of the total value/ }).locator('.recharts-bar-rectangle')).toHaveCount(4);
  await expect(page.getByRole('img', { name: /Funnel of the value/ }).locator('.recharts-funnel-trapezoid')).toHaveCount(5);

  expect(await heroFigures(page)).toEqual({
    expected: money(data.hero.expected_revenue_cents),
    open: money(data.hero.open_pipeline_cents),
    month: money(data.hero.won_this_month_cents),
    won12: money(data.hero.won_12m_cents),
    winRate: `${data.hero.win_rate}%`,
  });
  await expect(page.getByTestId('hero-expected-sub')).toHaveText(
    `from ${money(data.hero.open_pipeline_cents)} in ${data.hero.open_deals} open deals`,
  );

  // 12 month labels, ending with the current month.
  const labels = await page.locator('.revenue-chart .tick-month').allTextContents();
  expect(labels).toHaveLength(12);
  expect(labels[11]).toBe(MONTHS[new Date().getMonth()]);
  expect(data.months.at(-1)!.month).toBe(today().iso.slice(0, 7));

  // The tooltip of the current month says "so far".
  const chart = page.locator('.revenue-chart');
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width - 30, box.y + box.height / 2);
  await expect(page.locator('.chart-tooltip')).toContainText(`${today().shown.slice(0, 7)} · so far`);
  await expect(page.locator('.chart-tooltip')).toContainText(money(data.months.at(-1)!.won_cents));
});

test('marking a deal won changes the figures', async ({ page }) => {
  await page.goto('/');
  const before = await apiGet<Dashboard>(page, '/dashboard');
  await expect(page.getByTestId('hero-month')).toHaveText(money(before.hero.won_this_month_cents));

  await page.goto('/deals');
  await page.getByRole('link', { name: 'Summit Foods ERP' }).click();
  await page.getByRole('button', { name: 'Move to Won' }).click();
  await expect(page.getByText(/Summit Foods ERP moved to Won/)).toBeVisible();

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByTestId('hero-month')).toHaveText(money(before.hero.won_this_month_cents + 48_000_00));
  await expect(page.getByTestId('hero-open')).toHaveText(money(before.hero.open_pipeline_cents - 48_000_00));
  await expect(page.getByTestId('hero-won12')).toHaveText(money(before.hero.won_12m_cents + 48_000_00));
  await expect(
    page.getByRole('region', { name: 'Recent activity' }).getByText('Moved from Negotiation to Won').first(),
  ).toBeVisible();
});
