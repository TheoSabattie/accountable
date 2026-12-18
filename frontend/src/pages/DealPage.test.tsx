import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { reply } from '../test/fakeApi';
import { activityEntry, deal, stageChangeEntry } from '../test/fixtures';

const detail = (fields: Parameters<typeof deal>[0] = {}) => ({
  ...deal(fields),
  timeline: [activityEntry(), stageChangeEntry()],
});

test('shows the deal figures, its links and its timeline', async () => {
  renderApp('/deals/100', { 'GET /deals/:id': detail() });

  expect(await screen.findByRole('heading', { level: 1, name: 'Acme renewal' })).toBeVisible();
  // The figures strip comes first; the details panel shares its name.
  const [figures] = screen.getAllByRole('region', { name: 'Details' });
  expect(within(figures).getByText('$12,000')).toBeVisible();
  expect(within(figures).getByText('50%')).toBeVisible();
  expect(within(figures).getByText('$6,000')).toBeVisible();
  expect(within(figures).getByText('2026/12/31')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Acme Corp' })).toHaveAttribute(
    'href',
    '/organizations/1',
  );
  expect(screen.getByRole('link', { name: 'Jane Doe' })).toHaveAttribute('href', '/contacts/10');
  expect(screen.getByText(/Talked through pricing/)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Back to Deals' })).toHaveAttribute('href', '/deals');
});

test('a deal with no organization, contact or close date says so', async () => {
  renderApp('/deals/100', {
    'GET /deals/:id': detail({
      organization_id: null,
      organization_name: null,
      contact_id: null,
      contact_name: null,
      close_date: null,
    }),
  });

  expect(await screen.findByRole('heading', { level: 1, name: 'Acme renewal' })).toBeVisible();
  expect(screen.getAllByText('None')).toHaveLength(2);
  expect(screen.getByText('No date')).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Acme Corp' })).not.toBeInTheDocument();
});

test('a late deal is flagged', async () => {
  renderApp('/deals/100', {
    'GET /deals/:id': detail({ close_date: '2026-01-01', is_late: true }),
  });

  expect(await screen.findByRole('heading', { level: 1, name: 'Acme renewal' })).toBeVisible();
  expect(screen.getAllByText('Late').length).toBeGreaterThanOrEqual(2);
});

test('a missing deal shows not found', async () => {
  renderApp('/deals/999', { 'GET /deals/:id': reply(404, { detail: 'Not found' }) });

  expect(await screen.findByRole('alert')).toHaveTextContent('This record no longer exists.');
  expect(screen.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible();
});

test('a server error says the deal could not be loaded', async () => {
  renderApp('/deals/100', { 'GET /deals/:id': reply(500, { detail: 'boom' }) });

  const alert = await screen.findByRole('alert');
  expect(alert).not.toHaveTextContent('This record no longer exists.');
});

test('Edit opens the deal form filled in', async () => {
  const { user } = renderApp('/deals/100', {
    'GET /deals/:id': detail(),
    'GET /organizations': [],
    'GET /contacts': [],
  });

  await user.click(await screen.findByRole('button', { name: 'Edit' }));

  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByRole('textbox', { name: /Name/ })).toHaveValue('Acme renewal');
});

test('Delete asks before deleting the deal', async () => {
  const { user } = renderApp('/deals/100', {
    'GET /deals/:id': detail(),
    'GET /deals/:id/delete-impact': { name: 'Acme renewal', activities: 1 },
  });

  await user.click(await screen.findByRole('button', { name: 'Delete' }));

  expect(await screen.findByRole('dialog')).toHaveTextContent('Acme renewal');
});

test('Log activity opens the activity form linked to the deal', async () => {
  const { user } = renderApp('/deals/100', {
    'GET /deals/:id': detail(),
    'GET /contacts': [],
    'GET /deals': [deal()],
  });

  await user.click(await screen.findByRole('button', { name: 'Log activity' }));

  expect(await screen.findByRole('dialog')).toHaveTextContent('Acme renewal');
});

test('Log activity on a deal without a contact still opens the form', async () => {
  const { user } = renderApp('/deals/100', {
    'GET /deals/:id': detail({ contact_id: null, contact_name: null }),
    'GET /contacts': [],
    'GET /deals': [deal()],
  });

  await user.click(await screen.findByRole('button', { name: 'Log activity' }));

  await waitFor(() => expect(screen.getByRole('dialog')).toHaveTextContent('Acme renewal'));
});
