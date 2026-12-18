import { screen, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { reply, type FakeRequest } from '../test/fakeApi';
import { organization } from '../test/fixtures';

const organizations = [
  organization(),
  organization({ id: 2, name: 'Beta Ltd', industry: 'Retail', website: null }),
  organization({ id: 3, name: 'Gamma', industry: null }),
];

async function openNewOrganization(routes: Record<string, unknown> = {}) {
  const app = renderApp('/organizations', { 'GET /organizations': organizations, ...routes });
  await app.user.click(await screen.findByRole('button', { name: 'New organization' }));
  const drawer = await screen.findByRole('dialog', { name: 'New organization' });
  return { ...app, drawer };
}

const saves = (requests: FakeRequest[]) =>
  requests.filter((r) => ['POST', 'PUT'].includes(r.method));

test('a new organization is sent trimmed, with blank fields as null', async () => {
  const { user, requests, drawer } = await openNewOrganization({
    'POST /organizations': ({ body }: FakeRequest) => organization({ ...(body as object), id: 4 }),
  });
  await user.type(within(drawer).getByLabelText(/Name/), ' Delta Inc ');
  await user.type(within(drawer).getByLabelText('Notes'), 'Met at a fair');
  await user.type(within(drawer).getByLabelText('Industry'), ' ');
  await user.click(within(drawer).getByRole('button', { name: 'Save organization' }));

  expect(await screen.findByText('Delta Inc saved')).toBeInTheDocument();
  expect(saves(requests)).toEqual([
    expect.objectContaining({
      method: 'POST',
      path: '/organizations',
      body: { name: 'Delta Inc', website: null, industry: null, notes: 'Met at a fair' },
    }),
  ]);
});

test('the industry field suggests the industries already in use, once each', async () => {
  const { drawer } = await openNewOrganization();
  const industry = within(drawer).getByLabelText('Industry');
  const suggestions = document.getElementById(industry.getAttribute('list')!);
  expect([...suggestions!.querySelectorAll('option')].map((o) => o.value)).toEqual([
    'Retail',
    'Software',
  ]);
});

test('an organization needs a name', async () => {
  const { user, requests, drawer } = await openNewOrganization();
  await user.click(within(drawer).getByRole('button', { name: 'Save organization' }));
  expect(within(drawer).getByLabelText(/Name/)).toHaveAccessibleDescription('Required');
  expect(saves(requests)).toHaveLength(0);
});

test('editing an organization sends its changes with a PUT', async () => {
  const { user, requests } = renderApp('/organizations', {
    'GET /organizations': organizations,
    'PUT /organizations/:id': ({ body }: FakeRequest) => organization({ ...(body as object) }),
  });
  await user.click(await screen.findByRole('button', { name: 'Edit Beta Ltd' }));
  const drawer = await screen.findByRole('dialog', { name: 'Edit organization' });
  const website = within(drawer).getByLabelText('Website');
  await user.type(website, 'beta.example');
  await user.click(within(drawer).getByRole('button', { name: 'Save organization' }));

  expect(await screen.findByText('Beta Ltd saved')).toBeInTheDocument();
  expect(saves(requests)).toEqual([
    expect.objectContaining({
      path: '/organizations/2',
      body: { name: 'Beta Ltd', website: 'beta.example', industry: 'Retail', notes: null },
    }),
  ]);
});

test('a name already taken shows under the name', async () => {
  const { user, drawer } = await openNewOrganization({
    'POST /organizations': reply(422, { errors: { name: 'invalid' } }),
  });
  await user.type(within(drawer).getByLabelText(/Name/), 'Acme Corp');
  await user.click(within(drawer).getByRole('button', { name: 'Save organization' }));
  expect(await within(drawer).findByText('This value is not valid.')).toBeInTheDocument();
});

test('an unexpected server error says the changes were not saved', async () => {
  const { user, drawer } = await openNewOrganization({ 'POST /organizations': reply(500) });
  await user.type(within(drawer).getByLabelText(/Name/), 'Delta');
  await user.click(within(drawer).getByRole('button', { name: 'Save organization' }));
  expect(await screen.findByText('The changes were not saved. Try again.')).toBeInTheDocument();
});
