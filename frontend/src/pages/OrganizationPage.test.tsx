import { screen, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { reply } from '../test/fakeApi';
import { contact, deal, organization } from '../test/fixtures';
import type { Organization, OrganizationDetail } from '../lib/types';

const detail = (
  fields: Partial<Organization> = {},
  more: Partial<Pick<OrganizationDetail, 'contacts' | 'deals'>> = {},
): OrganizationDetail => ({
  ...organization(fields),
  contacts: [contact()],
  deals: [deal()],
  ...more,
});

function openOrganization(record: OrganizationDetail = detail()) {
  return renderApp('/organizations/1', {
    'GET /organizations/:id': record,
    'GET /organizations': [organization()],
    'GET /contacts': [contact()],
    'GET /organizations/:id/delete-impact': {
      name: record.name,
      contacts: 0,
      deals: 0,
      activities: 0,
      deals_kept_without_contact: [],
    },
  });
}

const region = (name: string) => screen.getByRole('region', { name });

test('shows the organization’s name, industry and details', async () => {
  openOrganization(detail({ notes: 'Prefers email' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Acme Corp' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to Organizations' })).toHaveAttribute(
    'href',
    '/organizations',
  );
  expect(screen.getByRole('link', { name: 'acme.example' })).toHaveAttribute(
    'href',
    'https://acme.example',
  );
  expect(screen.getByText('Prefers email')).toBeInTheDocument();
  const terms = screen.getAllByRole('term').map((term) => term.textContent);
  expect(terms).toEqual(['Website', 'Industry', 'Notes']);
});

test('details with no value are left out', async () => {
  openOrganization(detail({ website: null, industry: null, notes: null }));
  await screen.findByRole('heading', { level: 1, name: 'Acme Corp' });
  expect(screen.queryAllByRole('term')).toHaveLength(0);
});

test('lists its contacts, each linking to their page', async () => {
  openOrganization(
    detail(
      {},
      {
        contacts: [
          contact({ id: 10, name: 'Jane Doe', status: 'customer' }),
          contact({ id: 11, name: 'Bob Smith', job_title: 'CTO' }),
        ],
      },
    ),
  );
  const jane = await screen.findByRole('link', { name: /Jane Doe/ });
  expect(jane).toHaveAttribute('href', '/contacts/10');
  expect(jane).toHaveTextContent('Customer');
  expect(screen.getByRole('link', { name: /Bob Smith/ })).toHaveTextContent('CTO');
  expect(within(region('Contacts')).getByText('2 contacts')).toBeInTheDocument();
});

test('lists its deals, each linking to the deal', async () => {
  openOrganization();
  await screen.findByRole('heading', { level: 1, name: 'Acme Corp' });
  const row = within(region('Deals')).getByRole('link', { name: /Acme renewal/ });
  expect(row).toHaveAttribute('href', '/deals/100');
  expect(within(region('Deals')).getByText('1 deal')).toBeInTheDocument();
});

test('says so when it has no contacts or deals yet', async () => {
  openOrganization(detail({}, { contacts: [], deals: [] }));
  expect(await screen.findByText('No contacts at this organization yet.')).toBeInTheDocument();
  expect(screen.getByText('No deals with this organization yet.')).toBeInTheDocument();
});

test('Edit opens the organization form filled with it', async () => {
  const { user } = openOrganization();
  await screen.findByRole('heading', { level: 1, name: 'Acme Corp' });
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  const form = await screen.findByRole('dialog', { name: 'Edit organization' });
  expect(within(form).getByLabelText('Name')).toHaveValue('Acme Corp');
});

test('Delete asks to confirm deleting this organization', async () => {
  const { user } = openOrganization();
  await screen.findByRole('heading', { level: 1, name: 'Acme Corp' });
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  expect(await screen.findByRole('dialog', { name: 'Delete Acme Corp?' })).toBeInTheDocument();
});

test('adding a contact starts them at this organization', async () => {
  const { user } = openOrganization();
  await screen.findByRole('heading', { level: 1, name: 'Acme Corp' });
  await user.click(within(region('Contacts')).getByRole('button', { name: 'New contact' }));
  const form = await screen.findByRole('dialog', { name: 'New contact' });
  expect(within(form).getByRole('combobox', { name: 'Organization' })).toHaveValue('Acme Corp');
});

test('adding a deal starts it with this organization', async () => {
  const { user } = openOrganization();
  await screen.findByRole('heading', { level: 1, name: 'Acme Corp' });
  await user.click(within(region('Deals')).getByRole('button', { name: 'New deal' }));
  const form = await screen.findByRole('dialog', { name: 'New deal' });
  expect(within(form).getByRole('combobox', { name: 'Organization' })).toHaveValue('Acme Corp');
});

test('an organization that does not exist says so', async () => {
  renderApp('/organizations/99', { 'GET /organizations/:id': reply(404) });
  expect(await screen.findByRole('alert')).toHaveTextContent('This record no longer exists.');
  expect(screen.getByRole('heading', { level: 1, name: 'Organizations' })).toBeInTheDocument();
});

test('an address that is not a record number says the record does not exist', async () => {
  renderApp('/organizations/abc', { 'GET /organizations/:id': reply(422) });
  expect(await screen.findByRole('alert')).toHaveTextContent('This record no longer exists.');
});

test('a server error says the page could not be loaded', async () => {
  renderApp('/organizations/1', { 'GET /organizations/:id': reply(500) });
  expect(await screen.findByRole('alert')).toHaveTextContent('This page could not be loaded');
});
