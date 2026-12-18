import { screen, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { dashboard, deal } from '../test/fixtures';
import { MODE_STORAGE_KEY } from '../lib/mode';

const routes = { 'GET /dashboard': dashboard(), 'GET /deals': [] };

test('the rail links to every section and marks the current one', async () => {
  vi.stubGlobal('scrollTo', vi.fn());
  renderApp('/deals', routes);
  const rail = screen.getByRole('navigation', { name: 'Main' });
  expect(within(rail).getByRole('img', { name: 'Accountable' })).toBeInTheDocument();
  const links = within(rail).getAllByRole('link');
  expect(links.map((l) => [l.textContent, l.getAttribute('href')])).toEqual([
    ['Dashboard', '/'],
    ['Pipeline', '/pipeline'],
    ['Deals', '/deals'],
    ['Contacts', '/contacts'],
    ['Orgs', '/organizations'],
  ]);
  expect(within(rail).getByRole('link', { name: 'Deals' })).toHaveAttribute('aria-current', 'page');
  // The dashboard link matches its own address only, not every page under it.
  expect(within(rail).getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  await screen.findByRole('heading', { name: 'Deals', level: 1 });
});

test('moving to another page scrolls back to the top', async () => {
  const scrollTo = vi.fn();
  vi.stubGlobal('scrollTo', scrollTo);
  const { user } = renderApp('/deals', routes);
  expect(scrollTo).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole('link', { name: 'Dashboard' }));
  expect(await screen.findByRole('heading', { name: 'Dashboard', level: 1 })).toBeInTheDocument();
  expect(scrollTo).toHaveBeenCalledTimes(2);
  expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
});

test('the app loads the stages and types it needs on start', async () => {
  vi.stubGlobal('scrollTo', vi.fn());
  const { requests } = renderApp('/deals', routes);
  await screen.findByRole('heading', { name: 'Deals', level: 1 });
  expect(requests.map((r) => r.path)).toContain('/meta');
});

describe('the mode toggle', () => {
  const sections = {
    ...routes,
    'GET /contacts': [],
    'GET /organizations': [],
    'GET /deals/:id': deal({ id: 7, name: 'Summit Foods ERP' }),
    'GET /deals/:id/timeline': [],
  };
  const theme = () => document.documentElement.dataset.theme;
  const rail = () => screen.getByRole('navigation', { name: 'Main' });

  test.each(['/', '/pipeline', '/deals', '/contacts', '/organizations', '/deals/7'])(
    'sits after the section links on %s',
    (url) => {
      vi.stubGlobal('scrollTo', vi.fn());
      renderApp(url, sections);
      const toggle = within(rail()).getByRole('button', { name: 'Switch to dark mode' });
      const lastLink = within(rail()).getAllByRole('link').at(-1)!;
      expect(
        lastLink.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(toggle).toHaveAttribute('title', 'Switch to dark mode');
    },
  );

  test('switches the whole app to dark and back, saving each choice, with no reload', async () => {
    vi.stubGlobal('scrollTo', vi.fn());
    const { user } = renderApp('/deals', sections);
    const heading = await screen.findByRole('heading', { name: 'Deals', level: 1 });

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(theme()).toBe('dark');
    expect(localStorage.getItem(MODE_STORAGE_KEY)).toBe('dark');
    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(theme()).toBeUndefined();
    expect(localStorage.getItem(MODE_STORAGE_KEY)).toBe('light');

    // Same page, same content: nothing was reloaded or remounted.
    expect(window.location.pathname).toBe('/deals');
    expect(heading).toBeInTheDocument();
  });

  test('opens in the saved mode', () => {
    vi.stubGlobal('scrollTo', vi.fn());
    localStorage.setItem(MODE_STORAGE_KEY, 'dark');
    renderApp('/deals', sections);
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument();
  });

  test('works from the keyboard: Tab to it, then Enter or Space', async () => {
    vi.stubGlobal('scrollTo', vi.fn());
    const { user } = renderApp('/deals', sections);
    const toggle = screen.getByRole('button', { name: 'Switch to dark mode' });
    for (let i = 0; i < 10 && document.activeElement !== toggle; i++) await user.tab();
    expect(toggle).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(theme()).toBe('dark');
    await user.keyboard(' ');
    expect(theme()).toBeUndefined();
  });
});
