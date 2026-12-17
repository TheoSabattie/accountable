import { screen, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { dashboard } from '../test/fixtures';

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
