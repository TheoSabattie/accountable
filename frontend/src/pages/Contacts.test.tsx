import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { reply } from '../test/fakeApi';
import { contact, organization } from '../test/fixtures';

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);

const people = [
  contact({ id: 1, name: 'Lena Lead', status: 'lead' }),
  contact({ id: 2, name: 'Quinn Qualified', status: 'qualified' }),
  contact({ id: 3, name: 'Cara Customer', status: 'customer' }),
  contact({ id: 4, name: 'Liam Lead', status: 'lead' }),
];

const filter = () => screen.getByRole('radiogroup', { name: 'Filter by status' });

test('each status filter shows its count and its contacts, and goes in the address', async () => {
  const { user } = renderApp('/contacts', { 'GET /contacts': people });
  await screen.findByText('4 contacts');
  expect(within(filter()).getByRole('radio', { name: /^All\s*4$/ })).toBeChecked();
  expect(within(filter()).getByRole('radio', { name: /^Leads\s*2$/ })).toBeInTheDocument();
  expect(within(filter()).getByRole('radio', { name: /^Qualified\s*1$/ })).toBeInTheDocument();
  expect(within(filter()).getByRole('radio', { name: /^Customers\s*1$/ })).toBeInTheDocument();

  await user.click(within(filter()).getByRole('radio', { name: /Leads/ }));
  expect(names()).toEqual(['Lena Lead', 'Liam Lead']);
  expect(window.location.search).toBe('?status=lead');

  await user.click(within(filter()).getByRole('radio', { name: /All/ }));
  expect(names()).toHaveLength(4);
  expect(window.location.search).toBe('');
});

test('a status in the address starts the page filtered', async () => {
  renderApp('/contacts?status=customer', { 'GET /contacts': people });
  await screen.findByRole('link', { name: 'Cara Customer' });
  expect(names()).toEqual(['Cara Customer']);
  expect(within(filter()).getByRole('radio', { name: /Customers/ })).toBeChecked();
});

test('an unknown status in the address shows everyone', async () => {
  renderApp('/contacts?status=vip', { 'GET /contacts': people });
  await screen.findByText('4 contacts');
  expect(within(filter()).getByRole('radio', { name: /All/ })).toBeChecked();
});

test('a status with no contacts offers to show them all', async () => {
  const { user } = renderApp('/contacts?status=customer', {
    'GET /contacts': [contact({ status: 'lead' })],
  });
  expect(await screen.findByText('No contacts with this status.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Show all contacts' }));
  expect(await screen.findByRole('link', { name: 'Jane Doe' })).toBeInTheDocument();
  expect(window.location.search).toBe('');
});

test('with no contacts yet, the empty state offers to add one, even when filtered', async () => {
  renderApp('/contacts?status=lead', { 'GET /contacts': [] });
  expect(
    await screen.findByText('No contacts yet. Add the first person you deal with.'),
  ).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'New contact' })).toHaveLength(2);
});

test('each row links to the contact, their organization and their email', async () => {
  renderApp('/contacts', { 'GET /contacts': [contact()] });
  const row = (await screen.findByRole('link', { name: 'Jane Doe' })).closest('tr')!;
  expect(within(row).getByRole('link', { name: 'Jane Doe' })).toHaveAttribute(
    'href',
    '/contacts/10',
  );
  expect(within(row).getByRole('link', { name: 'Acme Corp' })).toHaveAttribute(
    'href',
    '/organizations/1',
  );
  expect(within(row).getByRole('link', { name: 'jane@acme.example' })).toHaveAttribute(
    'href',
    'mailto:jane@acme.example',
  );
  expect(row).toHaveTextContent('Buyer');
  expect(row).toHaveTextContent('+1 555 100 2000');
  expect(row).toHaveTextContent('Lead');
});

test('a contact with no organization or email has no links for them', async () => {
  renderApp('/contacts', {
    'GET /contacts': [
      contact({ organization_id: null, organization_name: null, email: null, phone: null }),
    ],
  });
  const row = (await screen.findByRole('link', { name: 'Jane Doe' })).closest('tr')!;
  expect(within(row).getAllByRole('link')).toHaveLength(1);
});

test('search finds contacts by job title, email or phone', async () => {
  const { user } = renderApp('/contacts', {
    'GET /contacts': [
      contact({ id: 1, name: 'Ana', job_title: 'CTO', email: 'ana@x.example', phone: '111' }),
      contact({ id: 2, name: 'Ben', job_title: 'Buyer', email: null, phone: null }),
      contact({ id: 3, name: 'Cy', job_title: null, organization_name: null }),
    ],
  });
  const search = await screen.findByRole('searchbox');
  await user.type(search, 'cto');
  expect(names()).toEqual(['Ana']);
  await user.clear(search);
  await user.type(search, '111');
  expect(names()).toEqual(['Ana']);
});

test('sorting by status follows lead, qualified, customer', async () => {
  const { user } = renderApp('/contacts', { 'GET /contacts': people });
  await user.click(await screen.findByRole('button', { name: 'Status' }));
  expect(names()).toEqual(['Lena Lead', 'Liam Lead', 'Quinn Qualified', 'Cara Customer']);
});

test('clicking a row opens the contact', async () => {
  const { user } = renderApp('/contacts', { 'GET /contacts': [contact()] });
  const row = (await screen.findByRole('link', { name: 'Jane Doe' })).closest('tr')!;
  await user.click(within(row).getByText('Buyer'));
  await waitFor(() => expect(window.location.pathname).toBe('/contacts/10'));
});

test('New contact starts as a lead when no filter is on', async () => {
  const { user } = renderApp('/contacts', {
    'GET /contacts': people,
    'GET /organizations': [organization()],
  });
  await screen.findByText('4 contacts');
  await user.click(screen.getByRole('button', { name: 'New contact' }));
  const form = await screen.findByRole('dialog', { name: 'New contact' });
  expect(within(form).getByRole('radio', { name: 'Lead' })).toBeChecked();
});

test('New contact takes the status being filtered on', async () => {
  const { user } = renderApp('/contacts?status=qualified', {
    'GET /contacts': people,
    'GET /organizations': [organization()],
  });
  await screen.findByRole('link', { name: 'Quinn Qualified' });
  await user.click(screen.getByRole('button', { name: 'New contact' }));
  const form = await screen.findByRole('dialog', { name: 'New contact' });
  expect(within(form).getByRole('radio', { name: 'Qualified' })).toBeChecked();
});

test('a row’s edit and delete buttons open that contact’s form and confirmation', async () => {
  const { user } = renderApp('/contacts', {
    'GET /contacts': [contact()],
    'GET /organizations': [organization()],
    'GET /contacts/:id/delete-impact': {
      name: 'Jane Doe',
      deals: 0,
      activities: 0,
      activities_with_deals: 0,
    },
  });
  await user.click(await screen.findByRole('button', { name: 'Edit Jane Doe' }));
  const form = await screen.findByRole('dialog', { name: 'Edit contact' });
  expect(within(form).getByLabelText('Name')).toHaveValue('Jane Doe');
  await user.click(within(form).getByRole('button', { name: 'Close' }));

  await user.click(screen.getByRole('button', { name: 'Delete Jane Doe' }));
  expect(await screen.findByRole('dialog', { name: 'Delete Jane Doe?' })).toBeInTheDocument();
});

test('a server error says the page could not be loaded', async () => {
  renderApp('/contacts', { 'GET /contacts': reply(500) });
  expect(await screen.findByRole('alert')).toHaveTextContent('This page could not be loaded');
});

test('sorting by organization, email or job title puts missing ones last', async () => {
  const { user } = renderApp('/contacts', {
    'GET /contacts': [
      contact({
        id: 1,
        name: 'Nobody',
        organization_id: null,
        organization_name: null,
        email: null,
        job_title: null,
      }),
      contact({ id: 2, name: 'Zed', organization_name: 'Zulu Inc', email: 'z@z.example' }),
      contact({
        id: 3,
        name: 'Ace',
        organization_name: 'Alpha Co',
        email: 'a@a.example',
        job_title: 'CEO',
      }),
    ],
  });
  await user.click(await screen.findByRole('button', { name: 'Organization' }));
  expect(names()).toEqual(['Ace', 'Zed', 'Nobody']);
  await user.click(screen.getByRole('button', { name: 'Email' }));
  expect(names()).toEqual(['Ace', 'Zed', 'Nobody']);
  await user.click(screen.getByRole('button', { name: 'Job title' }));
  expect(names()).toEqual(['Zed', 'Ace', 'Nobody']);
});
