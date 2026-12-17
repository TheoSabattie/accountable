import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { reply } from '../test/fakeApi';
import { contact, deal, organization } from '../test/fixtures';

const firstCells = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);

const supportingRoutes = {
  'GET /organizations': [organization()],
  'GET /contacts': [contact()],
};

test('open deals come first, soonest close date first, then by name', async () => {
  renderApp('/deals', {
    'GET /deals': [
      deal({ id: 1, name: 'Zeta closed', stage: 'won', close_date: '2026-01-01' }),
      deal({ id: 2, name: 'Undated', close_date: null }),
      deal({ id: 3, name: 'Late December', close_date: '2026-12-31' }),
      deal({ id: 4, name: 'Gamma', stage: 'new', close_date: '2026-12-20' }),
      deal({ id: 5, name: 'Delta', stage: 'new', close_date: '2026-12-20' }),
      deal({ id: 6, name: 'Also undated', close_date: null }),
    ],
  });
  await screen.findByText('6 deals');
  expect(firstCells()).toEqual([
    'Delta',
    'Gamma',
    'Late December',
    'Also undated',
    'Undated',
    'Zeta closed',
  ]);
});

test('each row shows its figures and links to the deal, organization and contact', async () => {
  renderApp('/deals', { 'GET /deals': [deal()] });
  const row = (await screen.findByRole('link', { name: 'Acme renewal' })).closest('tr')!;
  expect(within(row).getByRole('link', { name: 'Acme renewal' })).toHaveAttribute(
    'href',
    '/deals/100',
  );
  expect(within(row).getByRole('link', { name: 'Acme Corp' })).toHaveAttribute(
    'href',
    '/organizations/1',
  );
  expect(within(row).getByRole('link', { name: 'Jane Doe' })).toHaveAttribute(
    'href',
    '/contacts/10',
  );
  expect(row).toHaveTextContent('Proposal');
  expect(row).toHaveTextContent('$12,000');
  expect(row).toHaveTextContent('50%');
  expect(row).toHaveTextContent('$6,000');
  expect(row).toHaveTextContent('2026/12/31');
});

test('a late deal is flagged and a deal with no date says so', async () => {
  renderApp('/deals', {
    'GET /deals': [
      deal({ id: 1, name: 'Overdue', close_date: '2026-12-01', is_late: true }),
      deal({
        id: 2,
        name: 'Loose',
        close_date: null,
        organization_id: null,
        organization_name: null,
        contact_id: null,
        contact_name: null,
      }),
    ],
  });
  const late = (await screen.findByRole('link', { name: 'Overdue' })).closest('tr')!;
  expect(within(late).getByText('Late')).toBeInTheDocument();
  const loose = screen.getByRole('link', { name: 'Loose' }).closest('tr')!;
  expect(within(loose).getByText('No date')).toBeInTheDocument();
  expect(within(loose).getAllByRole('link')).toHaveLength(1);
});

test('search finds deals by organization or contact name', async () => {
  const { user } = renderApp('/deals', {
    'GET /deals': [
      deal({ id: 1, name: 'First', contact_name: 'Jane Doe' }),
      deal({ id: 2, name: 'Second', contact_name: 'Bob Smith', organization_name: 'Beta Ltd' }),
      deal({ id: 3, name: 'Third', organization_name: null, contact_name: null }),
    ],
  });
  await user.type(await screen.findByRole('searchbox'), 'bob');
  expect(firstCells()).toEqual(['Second']);
  expect(screen.getByText('1 of 3 deals')).toBeInTheDocument();
  await user.clear(screen.getByRole('searchbox'));
  await user.type(screen.getByRole('searchbox'), 'beta');
  expect(firstCells()).toEqual(['Second']);
});

test('sorting by stage follows the pipeline order', async () => {
  const { user } = renderApp('/deals', {
    'GET /deals': [
      deal({ id: 1, name: 'At negotiation', stage: 'negotiation' }),
      deal({ id: 2, name: 'At new', stage: 'new' }),
      deal({ id: 3, name: 'At qualified', stage: 'qualified' }),
    ],
  });
  await user.click(await screen.findByRole('button', { name: 'Stage' }));
  expect(firstCells()).toEqual(['At new', 'At qualified', 'At negotiation']);
});

test('clicking a row opens the deal', async () => {
  const { user } = renderApp('/deals', { 'GET /deals': [deal()] });
  const row = (await screen.findByRole('link', { name: 'Acme renewal' })).closest('tr')!;
  await user.click(within(row).getByText('50%'));
  await waitFor(() => expect(window.location.pathname).toBe('/deals/100'));
});

test('New deal opens an empty deal form', async () => {
  const { user } = renderApp('/deals', { 'GET /deals': [deal()], ...supportingRoutes });
  await screen.findByRole('link', { name: 'Acme renewal' });
  await user.click(screen.getByRole('button', { name: 'New deal' }));
  const form = await screen.findByRole('dialog', { name: 'New deal' });
  expect(within(form).getByLabelText('Name')).toHaveValue('');
});

test('a row’s edit button opens the form filled with that deal', async () => {
  const { user } = renderApp('/deals', { 'GET /deals': [deal()], ...supportingRoutes });
  await user.click(await screen.findByRole('button', { name: 'Edit Acme renewal' }));
  const form = await screen.findByRole('dialog', { name: 'Edit deal' });
  expect(within(form).getByLabelText('Name')).toHaveValue('Acme renewal');
});

test('a row’s delete button asks to confirm deleting that deal', async () => {
  const { user, requests } = renderApp('/deals', {
    'GET /deals': [deal()],
    'GET /deals/:id/delete-impact': { name: 'Acme renewal', activities: 2 },
  });
  await user.click(await screen.findByRole('button', { name: 'Delete Acme renewal' }));
  expect(await screen.findByRole('dialog', { name: 'Delete Acme renewal?' })).toBeInTheDocument();
  expect(requests.map((r) => r.path)).toContain('/deals/100/delete-impact');
});

test('with no deals yet, the empty state offers to add one', async () => {
  const { user } = renderApp('/deals', { 'GET /deals': [], ...supportingRoutes });
  expect(
    await screen.findByText('No deals yet. Add the first potential sale.'),
  ).toBeInTheDocument();
  expect(screen.getByText('0 deals')).toBeInTheDocument();
  const [, emptyAction] = screen.getAllByRole('button', { name: 'New deal' });
  await user.click(emptyAction);
  expect(await screen.findByRole('dialog', { name: 'New deal' })).toBeInTheDocument();
});

test('shows loading until the deals arrive', async () => {
  renderApp('/deals', { 'GET /deals': () => new Promise(() => {}) });
  expect(await screen.findByText('Loading…')).toBeInTheDocument();
});

test('a server error says the page could not be loaded', async () => {
  renderApp('/deals', { 'GET /deals': reply(500) });
  expect(await screen.findByRole('alert')).toHaveTextContent('This page could not be loaded');
});

test('sorting by organization, contact or close date puts missing ones last', async () => {
  const { user } = renderApp('/deals', {
    'GET /deals': [
      deal({
        id: 1,
        name: 'Bare',
        organization_id: null,
        organization_name: null,
        contact_id: null,
        contact_name: null,
        close_date: null,
      }),
      deal({
        id: 2,
        name: 'Zed',
        organization_name: 'Zulu Inc',
        contact_name: 'Zoe',
        close_date: '2027-03-01',
      }),
      deal({
        id: 3,
        name: 'Ace',
        organization_name: 'Alpha Co',
        contact_name: 'Abe',
        close_date: '2026-12-20',
      }),
    ],
  });
  await user.click(await screen.findByRole('button', { name: 'Organization' }));
  expect(firstCells()).toEqual(['Ace', 'Zed', 'Bare']);
  await user.click(screen.getByRole('button', { name: 'Main contact' }));
  expect(firstCells()).toEqual(['Ace', 'Zed', 'Bare']);
  await user.click(screen.getByRole('button', { name: 'Close date' }));
  expect(firstCells()).toEqual(['Ace', 'Zed', 'Bare']);
});
