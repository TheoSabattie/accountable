import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { reply } from '../test/fakeApi';
import { contact, organization } from '../test/fixtures';
import type { FakeRequest } from '../test/fakeApi';

const lists = {
  'GET /contacts': [contact()],
  'GET /organizations': [organization(), organization({ id: 2, name: 'Beta Ltd' })],
};

async function openNewContact(routes: Record<string, unknown> = {}, url = '/contacts') {
  const app = renderApp(url, { ...lists, ...routes });
  await app.user.click(await screen.findByRole('button', { name: 'New contact' }));
  const drawer = await screen.findByRole('dialog', { name: 'New contact' });
  return { ...app, drawer };
}

const saves = (requests: FakeRequest[]) =>
  requests.filter((r) => r.method === 'POST' || r.method === 'PUT');

test('a new contact is sent with blank fields as null, and the drawer closes with a toast', async () => {
  const { user, requests, drawer } = await openNewContact({
    'POST /contacts': ({ body }: FakeRequest) => contact({ ...(body as object), id: 11 }),
  });
  await user.type(within(drawer).getByLabelText(/Name/), '  Ann Lee  ');
  await user.type(within(drawer).getByLabelText('Phone'), '   ');
  await user.click(within(drawer).getByRole('combobox', { name: 'Organization' }));
  await user.click(screen.getByRole('option', { name: /Beta Ltd/ }));
  await user.click(within(drawer).getByRole('radio', { name: 'Customer' }));
  await user.click(within(drawer).getByRole('button', { name: 'Save contact' }));

  expect(await screen.findByText('Ann Lee saved')).toBeInTheDocument();
  expect(screen.queryByRole('dialog', { name: 'New contact' })).not.toBeInTheDocument();
  expect(saves(requests)).toEqual([
    expect.objectContaining({
      method: 'POST',
      path: '/contacts',
      body: {
        name: 'Ann Lee',
        email: null,
        phone: null,
        job_title: null,
        organization_id: 2,
        status: 'customer',
      },
    }),
  ]);
});

test('a missing name and a malformed email are flagged before anything is sent', async () => {
  const { user, requests, drawer } = await openNewContact();
  await user.type(within(drawer).getByLabelText('Email'), 'not-an-email');
  await user.click(within(drawer).getByRole('button', { name: 'Save contact' }));

  expect(within(drawer).getByLabelText(/Name/)).toHaveAccessibleDescription('Required');
  expect(within(drawer).getByLabelText('Email')).toHaveAccessibleDescription(
    'Enter an email address like jane@example.com.',
  );
  expect(saves(requests)).toHaveLength(0);

  await user.type(within(drawer).getByLabelText(/Name/), 'A');
  expect(within(drawer).getByLabelText(/Name/)).not.toHaveAccessibleDescription();
});

test('a new contact opened from a status filter starts with that status', async () => {
  const { user } = renderApp('/contacts', lists);
  await user.click(await screen.findByRole('radio', { name: /Customers/ }));
  await user.click(screen.getByRole('button', { name: 'New contact' }));
  const drawer = await screen.findByRole('dialog', { name: 'New contact' });
  expect(within(drawer).getByRole('radio', { name: 'Customer' })).toBeChecked();
});

test('editing a contact starts from its values and sends a PUT', async () => {
  const { user, requests } = renderApp('/contacts', {
    ...lists,
    'GET /contacts': [contact({ email: null, phone: null, job_title: null })],
    'PUT /contacts/:id': ({ body }: FakeRequest) => contact({ ...(body as object) }),
  });
  await user.click(await screen.findByRole('button', { name: 'Edit Jane Doe' }));
  const drawer = await screen.findByRole('dialog', { name: 'Edit contact' });
  expect(within(drawer).getByLabelText(/Name/)).toHaveValue('Jane Doe');
  expect(within(drawer).getByRole('combobox', { name: 'Organization' })).toHaveValue('Acme Corp');
  await user.type(within(drawer).getByLabelText('Job title'), 'CTO');
  await user.click(within(drawer).getByRole('button', { name: 'Save contact' }));

  expect(await screen.findByText('Jane Doe saved')).toBeInTheDocument();
  expect(saves(requests)).toEqual([
    expect.objectContaining({
      method: 'PUT',
      path: '/contacts/10',
      body: expect.objectContaining({ job_title: 'CTO', email: null, organization_id: 1 }),
    }),
  ]);
});

test('a field error from the server shows under that field and the drawer stays open', async () => {
  const { user, drawer } = await openNewContact({
    'POST /contacts': reply(422, { errors: { email: 'invalid_email' } }),
  });
  await user.type(within(drawer).getByLabelText(/Name/), 'Ann');
  await user.click(within(drawer).getByRole('button', { name: 'Save contact' }));

  expect(
    await within(drawer).findByText('Enter an email address like jane@example.com.'),
  ).toBeInTheDocument();
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

test('a server error on a field the form does not show becomes a toast', async () => {
  const { user, drawer } = await openNewContact({
    'POST /contacts': reply(422, { errors: { status: 'invalid' } }),
  });
  await user.type(within(drawer).getByLabelText(/Name/), 'Ann');
  await user.click(within(drawer).getByRole('button', { name: 'Save contact' }));

  expect(await screen.findByText('This value is not valid.')).toBeInTheDocument();
  expect(screen.getByRole('dialog', { name: 'New contact' })).toBeInTheDocument();
});

test('saving a contact deleted meanwhile says it no longer exists', async () => {
  const { user } = renderApp('/contacts', { ...lists, 'PUT /contacts/:id': reply(404) });
  await user.click(await screen.findByRole('button', { name: 'Edit Jane Doe' }));
  await user.click(await screen.findByRole('button', { name: 'Save contact' }));
  expect(await screen.findByText('This record no longer exists.')).toBeInTheDocument();
});

test('a server failure says the changes were not saved', async () => {
  const { user, drawer } = await openNewContact({ 'POST /contacts': reply(500) });
  await user.type(within(drawer).getByLabelText(/Name/), 'Ann');
  await user.click(within(drawer).getByRole('button', { name: 'Save contact' }));
  expect(await screen.findByText('The changes were not saved. Try again.')).toBeInTheDocument();
  await waitFor(() =>
    expect(within(drawer).getByRole('button', { name: 'Save contact' })).toBeEnabled(),
  );
});
