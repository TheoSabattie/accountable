import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { reply } from '../test/fakeApi';
import { organization } from '../test/fixtures';

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);

test('each row shows the organization’s figures and links to it', async () => {
  renderApp('/organizations', {
    'GET /organizations': [organization({ contact_count: 3, open_deal_count: 2 })],
  });
  const row = (await screen.findByRole('link', { name: 'Acme Corp' })).closest('tr')!;
  expect(within(row).getByRole('link', { name: 'Acme Corp' })).toHaveAttribute(
    'href',
    '/organizations/1',
  );
  expect(row).toHaveTextContent('Software');
  expect(
    within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent),
  ).toEqual(expect.arrayContaining(['3', '2', '$12,000']));
});

test('a website opens in a new tab, with https added when it has no scheme', async () => {
  renderApp('/organizations', {
    'GET /organizations': [
      organization({ id: 1, name: 'Bare', website: 'bare.example' }),
      organization({ id: 2, name: 'Plain', website: 'http://plain.example' }),
      organization({ id: 3, name: 'None', website: null }),
    ],
  });
  const bare = await screen.findByRole('link', { name: 'bare.example' });
  expect(bare).toHaveAttribute('href', 'https://bare.example');
  expect(bare).toHaveAttribute('target', '_blank');
  expect(screen.getByRole('link', { name: 'http://plain.example' })).toHaveAttribute(
    'href',
    'http://plain.example',
  );
  const none = screen.getByRole('link', { name: 'None' }).closest('tr')!;
  expect(within(none).getAllByRole('link')).toHaveLength(1);
});

test('search finds organizations by industry or website', async () => {
  const { user } = renderApp('/organizations', {
    'GET /organizations': [
      organization({ id: 1, name: 'Acme Corp', industry: 'Software', website: 'acme.example' }),
      organization({ id: 2, name: 'Beta Ltd', industry: 'Retail', website: null }),
      organization({ id: 3, name: 'Gamma', industry: null, website: null }),
    ],
  });
  const search = await screen.findByRole('searchbox');
  await user.type(search, 'retail');
  expect(names()).toEqual(['Beta Ltd']);
  await user.clear(search);
  await user.type(search, 'acme.ex');
  expect(names()).toEqual(['Acme Corp']);
});

test('sorting by open pipeline value goes by amount', async () => {
  const { user } = renderApp('/organizations', {
    'GET /organizations': [
      organization({ id: 1, name: 'Big', open_pipeline_cents: 9_000_000 }),
      organization({ id: 2, name: 'Small', open_pipeline_cents: 50_000 }),
      organization({ id: 3, name: 'Mid', open_pipeline_cents: 1_000_000 }),
    ],
  });
  const header = await screen.findByRole('button', { name: 'Open pipeline value' });
  await user.click(header);
  expect(names()).toEqual(['Small', 'Mid', 'Big']);
  await user.click(header);
  expect(names()).toEqual(['Big', 'Mid', 'Small']);
});

test('clicking a row opens the organization', async () => {
  const { user } = renderApp('/organizations', { 'GET /organizations': [organization()] });
  const row = (await screen.findByRole('link', { name: 'Acme Corp' })).closest('tr')!;
  await user.click(within(row).getByText('Software'));
  await waitFor(() => expect(window.location.pathname).toBe('/organizations/1'));
});

test('New organization opens an empty form', async () => {
  const { user } = renderApp('/organizations', { 'GET /organizations': [organization()] });
  await screen.findByRole('link', { name: 'Acme Corp' });
  await user.click(screen.getByRole('button', { name: 'New organization' }));
  const form = await screen.findByRole('dialog', { name: 'New organization' });
  expect(within(form).getByLabelText('Name')).toHaveValue('');
});

test('a row’s edit and delete buttons open that organization’s form and confirmation', async () => {
  const { user } = renderApp('/organizations', {
    'GET /organizations': [organization()],
    'GET /organizations/:id/delete-impact': {
      name: 'Acme Corp',
      contacts: 0,
      deals: 0,
      activities: 0,
      deals_kept_without_contact: [],
    },
  });
  await user.click(await screen.findByRole('button', { name: 'Edit Acme Corp' }));
  const form = await screen.findByRole('dialog', { name: 'Edit organization' });
  expect(within(form).getByLabelText('Name')).toHaveValue('Acme Corp');
  await user.click(within(form).getByRole('button', { name: 'Close' }));

  await user.click(screen.getByRole('button', { name: 'Delete Acme Corp' }));
  expect(await screen.findByRole('dialog', { name: 'Delete Acme Corp?' })).toBeInTheDocument();
});

test('with no organizations yet, the empty state offers to add one', async () => {
  const { user } = renderApp('/organizations', { 'GET /organizations': [] });
  expect(
    await screen.findByText('No organizations yet. Add the first company you work with.'),
  ).toBeInTheDocument();
  const [, emptyAction] = screen.getAllByRole('button', { name: 'New organization' });
  await user.click(emptyAction);
  expect(await screen.findByRole('dialog', { name: 'New organization' })).toBeInTheDocument();
});

test('a server error says the page could not be loaded', async () => {
  renderApp('/organizations', { 'GET /organizations': reply(500) });
  expect(await screen.findByRole('alert')).toHaveTextContent('This page could not be loaded');
});

test('sorting by website or industry puts missing ones last', async () => {
  const { user } = renderApp('/organizations', {
    'GET /organizations': [
      organization({ id: 1, name: 'Blank', website: null, industry: null }),
      organization({ id: 2, name: 'Zed', website: 'zed.example', industry: 'Retail' }),
      organization({ id: 3, name: 'Ace', website: 'ace.example', industry: 'Mining' }),
    ],
  });
  await user.click(await screen.findByRole('button', { name: 'Website' }));
  expect(names()).toEqual(['Ace', 'Zed', 'Blank']);
  await user.click(screen.getByRole('button', { name: 'Industry' }));
  expect(names()).toEqual(['Ace', 'Zed', 'Blank']);
});
