import { test, expect } from './fixtures';
import type { Locator, Page } from '@playwright/test';

const LIGHT_PAGE = 'rgb(240, 244, 245)';
const DARK_PAGE = 'rgb(4, 35, 46)';
const MIDNIGHT = 'rgb(7, 59, 76)';
const SEA_MIST = 'rgb(205, 216, 219)';

const background = (target: Locator) => target.evaluate((el) => getComputedStyle(el).backgroundColor);
const color = (target: Locator) => target.evaluate((el) => getComputedStyle(el).color);
const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme ?? null);
const toDark = (page: Page) => page.getByRole('button', { name: 'Switch to dark mode' });
const toLight = (page: Page) => page.getByRole('button', { name: 'Switch to light mode' });
const nav = (page: Page) => page.getByRole('navigation', { name: 'Main' });

async function expectDark(page: Page) {
  expect(await theme(page)).toBe('dark');
  await expect.poll(() => background(page.locator('body'))).toBe(DARK_PAGE);
}

test('a first visit opens in light mode', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  expect(await theme(page)).toBeNull();
  expect(await background(page.locator('body'))).toBe(LIGHT_PAGE);
  await expect(nav(page).getByRole('button', { name: 'Switch to dark mode' })).toBeVisible();
});

test('the toggle turns the app dark at once, with no reload, and the rail stays Midnight', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await page.evaluate(() => Object.assign(window, { sameVisit: true }));

  await toDark(page).click();
  await expectDark(page);
  expect(await background(page.locator('.panel').first())).toBe(MIDNIGHT);
  expect(await color(page.getByRole('heading', { name: 'Dashboard', level: 1 }))).toBe(SEA_MIST);
  expect(await background(page.locator('.rail-track'))).toBe(MIDNIGHT);
  await expect(toLight(page)).toBeVisible();
  expect(await page.evaluate(() => 'sameVisit' in window)).toBe(true);
});

test('dark mode is remembered after a reload, from the first paint', async ({ page }) => {
  await page.goto('/');
  await toDark(page).click();
  await expectDark(page);

  await page.reload();
  await expectDark(page);
  await expect(toLight(page)).toBeVisible();

  // Record the mode the moment <body> appears: before any module script, React
  // included, has run. Only the script in index.html can have set it by then.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      Object.assign(window, { themeAtBody: document.documentElement.dataset.theme ?? null });
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  expect(await page.evaluate(() => (window as unknown as { themeAtBody: unknown }).themeAtBody)).toBe(
    'dark',
  );
});

test('dark mode follows across sections, charts included', async ({ page }) => {
  await page.goto('/');
  await toDark(page).click();

  for (const section of ['Pipeline', 'Deals']) {
    await nav(page).getByRole('link', { name: section }).click();
    await expect(page.getByRole('heading', { name: section, level: 1 })).toBeVisible();
    await expectDark(page);
  }
  await page.getByRole('link', { name: 'Summit Foods ERP' }).click();
  await expect(page.getByRole('heading', { name: 'Summit Foods ERP', level: 1 })).toBeVisible();
  await expectDark(page);

  await nav(page).getByRole('link', { name: 'Dashboard' }).click();
  await expectDark(page);
  const chart = page.locator('.revenue-chart');
  const gridLine = chart.locator('.recharts-cartesian-grid-horizontal line').first();
  const firstMonth = chart.locator('.tick-month').first();
  await expect(gridLine).toBeAttached();
  const chartColors = async () => [
    await gridLine.evaluate((el) => getComputedStyle(el).stroke),
    await firstMonth.evaluate((el) => getComputedStyle(el).fill),
  ];
  const [darkGrid, darkMonth] = await chartColors();

  // The charts follow the mode: back in light, the grid and the axis change color.
  await toLight(page).click();
  const [lightGrid, lightMonth] = await chartColors();
  expect(lightGrid).not.toBe(darkGrid);
  expect(lightMonth).not.toBe(darkMonth);
});

test('toggling again goes back to light, and a reload stays light', async ({ page }) => {
  await page.goto('/pipeline');
  await toDark(page).click();
  await expectDark(page);

  await toLight(page).click();
  expect(await theme(page)).toBeNull();
  await expect.poll(() => background(page.locator('body'))).toBe(LIGHT_PAGE);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pipeline', level: 1 })).toBeVisible();
  expect(await theme(page)).toBeNull();
  expect(await background(page.locator('body'))).toBe(LIGHT_PAGE);
});

test('the toggle works from the keyboard', async ({ page }) => {
  await page.goto('/deals');
  await expect(page.getByRole('heading', { name: 'Deals', level: 1 })).toBeVisible();
  const toggle = toDark(page);
  while (!(await toggle.evaluate((el) => el === document.activeElement))) {
    await page.keyboard.press('Tab');
  }
  await expect(toggle).toBeFocused();
  await page.keyboard.press('Enter');
  await expectDark(page);
  await expect(toLight(page)).toBeFocused();
});
