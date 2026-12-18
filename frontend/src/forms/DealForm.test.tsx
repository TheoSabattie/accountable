import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DealForm } from './DealForm';
import { keys } from '../lib/api';
import { todayIso } from '../lib/format';
import { renderApp } from '../test/renderApp';
import { reply, type FakeRequest } from '../test/fakeApi';
import {
  contact as fixtureContact,
  deal,
  organization as fixtureOrganization,
} from '../test/fixtures';
import type { Contact, Deal, Organization } from '../lib/types';

const organization = (id: number, name: string) =>
  ({ id, name, industry: 'Software' }) as Organization;
const contact = (
  id: number,
  name: string,
  organization_id: number | null,
  organization_name: string | null,
) =>
  ({ id, name, organization_id, organization_name, job_title: 'Buyer', status: 'lead' }) as Contact;

function setup(record?: Deal) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(keys.organizations, [
    organization(1, 'Acme Corp'),
    organization(2, 'Beta Ltd'),
  ]);
  client.setQueryData(keys.meta, {
    stages: [
      { code: 'new', probability: 5, open: true },
      { code: 'qualified', probability: 20, open: true },
      { code: 'proposal', probability: 40, open: true },
      { code: 'negotiation', probability: 70, open: true },
      { code: 'won', probability: 100, open: false },
      { code: 'lost', probability: 0, open: false },
    ],
    statuses: ['lead', 'qualified', 'customer'],
    activity_types: ['note', 'call', 'email'],
    today: '2026-12-15',
  });
  client.setQueryData(keys.contacts, [
    contact(10, 'Jane Doe', 2, 'Beta Ltd'),
    contact(11, 'Solo Sam', null, null),
  ]);
  render(
    <QueryClientProvider client={client}>
      <DealForm record={record} onClose={() => {}} onSaved={() => {}} />
    </QueryClientProvider>,
  );
}

test('picking a stage fills the probability with its usual one', async () => {
  setup();
  const probability = screen.getByLabelText('Probability');
  expect(probability).toHaveValue('5');
  await userEvent.selectOptions(screen.getByLabelText('Stage'), 'negotiation');
  expect(probability).toHaveValue('70');
  await userEvent.selectOptions(screen.getByLabelText('Stage'), 'lost');
  expect(probability).toHaveValue('0');
});

test('a probability typed after picking the stage is kept', async () => {
  setup();
  await userEvent.selectOptions(screen.getByLabelText('Stage'), 'proposal');
  const probability = screen.getByLabelText('Probability');
  await userEvent.clear(probability);
  await userEvent.type(probability, '55');
  await userEvent.type(screen.getByLabelText('Name'), 'Deal');
  expect(probability).toHaveValue('55');
});

test('picking a contact fills an empty organization', async () => {
  setup();
  await userEvent.click(screen.getByRole('combobox', { name: 'Main contact' }));
  await userEvent.click(screen.getByRole('option', { name: /Jane Doe/ }));
  expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveValue('Beta Ltd');
});

test('picking a contact keeps an organization already chosen', async () => {
  setup();
  await userEvent.click(screen.getByRole('combobox', { name: 'Organization' }));
  await userEvent.click(screen.getByRole('option', { name: /Acme Corp/ }));
  await userEvent.click(screen.getByRole('combobox', { name: 'Main contact' }));
  // The organization's contacts come first: Acme has none, so everyone else follows.
  expect(screen.getByText('Everyone else')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('option', { name: /Jane Doe/ }));
  expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveValue('Acme Corp');
});

test('required fields and a bad amount show errors under the fields', async () => {
  setup();
  await userEvent.click(screen.getByRole('button', { name: 'Save deal' }));
  expect(screen.getAllByText('Required', { selector: '.field-error' })).toHaveLength(2);
  await userEvent.type(screen.getByLabelText('Value'), '12.345');
  await userEvent.click(screen.getByRole('button', { name: 'Save deal' }));
  expect(screen.getByText('Enter an amount like 12,500 or 12,500.50.')).toBeInTheDocument();
});

test("going back to the deal's own stage brings back its hand-set probability (R3)", async () => {
  setup({
    id: 5,
    name: 'Deal',
    stage: 'proposal',
    probability: 55,
    value_cents: 100000,
    close_date: null,
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
  } as Deal);
  const probability = screen.getByLabelText('Probability');
  expect(probability).toHaveValue('55');
  await userEvent.selectOptions(screen.getByLabelText('Stage'), 'negotiation');
  expect(probability).toHaveValue('70');
  await userEvent.selectOptions(screen.getByLabelText('Stage'), 'proposal');
  expect(probability).toHaveValue('55');
});

describe('saving deals in the app', () => {
  const routes = {
    'GET /deals': [deal()],
    'GET /organizations': [fixtureOrganization()],
    'GET /contacts': [fixtureContact()],
  };

  async function openNewDeal(more: Record<string, unknown> = {}) {
    const app = renderApp('/deals', { ...routes, ...more });
    await app.user.click(await screen.findByRole('button', { name: 'New deal' }));
    const drawer = await screen.findByRole('dialog', { name: 'New deal' });
    return { ...app, drawer };
  }

  async function editDeal(record: Deal, more: Record<string, unknown> = {}) {
    const app = renderApp('/deals', { ...routes, 'GET /deals': [record], ...more });
    await app.user.click(await screen.findByRole('button', { name: `Edit ${record.name}` }));
    const drawer = await screen.findByRole('dialog', { name: 'Edit deal' });
    return { ...app, drawer };
  }

  const saves = (requests: FakeRequest[]) =>
    requests.filter((r) => ['POST', 'PUT'].includes(r.method));

  test('a new deal is sent in cents with today, and a toast confirms it', async () => {
    const { user, requests, drawer } = await openNewDeal({
      'POST /deals': ({ body }: FakeRequest) => ({
        ...deal(body as Partial<Deal>),
        new_customer: null,
      }),
    });
    await user.type(within(drawer).getByLabelText(/Name/), 'Big deal');
    await user.type(within(drawer).getByLabelText(/Value/), '12,500.50');
    await user.type(within(drawer).getByLabelText('Close date'), '2027/01/31');
    await user.click(within(drawer).getByRole('button', { name: 'Save deal' }));

    expect(await screen.findByText('Big deal saved')).toBeInTheDocument();
    expect(saves(requests)).toEqual([
      expect.objectContaining({
        method: 'POST',
        path: '/deals',
        body: {
          name: 'Big deal',
          organization_id: null,
          contact_id: null,
          stage: 'new',
          value_cents: 1_250_050,
          probability: 10,
          close_date: '2027-01-31',
          today: todayIso(),
        },
      }),
    ]);
  });

  test('a probability out of range and a bad close date are flagged', async () => {
    const { user, requests, drawer } = await openNewDeal();
    await user.type(within(drawer).getByLabelText(/Name/), 'Deal');
    await user.type(within(drawer).getByLabelText(/Value/), '100');
    const probability = within(drawer).getByLabelText('Probability');
    await user.clear(probability);
    await user.type(probability, '150');
    await user.type(within(drawer).getByLabelText('Close date'), 'tomorrow');
    await user.click(within(drawer).getByRole('button', { name: 'Save deal' }));

    expect(probability).toHaveAccessibleDescription('Enter a number from 0 to 100.');
    expect(within(drawer).getByLabelText('Close date')).toHaveAccessibleDescription(
      'Enter a date like 2026/12/15.',
    );
    expect(saves(requests)).toHaveLength(0);
  });

  test('moving a deal to Won says so, with its close date and a new customer', async () => {
    const { user, drawer } = await editDeal(deal(), {
      'PUT /deals/:id': ({ body }: FakeRequest) => ({
        ...deal({ ...(body as Partial<Deal>), close_date: '2026-12-15' }),
        new_customer: { id: 1, name: 'Acme Corp' },
      }),
    });
    await user.selectOptions(within(drawer).getByLabelText(/Stage/), 'won');
    await user.click(within(drawer).getByRole('button', { name: 'Save deal' }));

    expect(await screen.findByText('Acme renewal saved')).toBeInTheDocument();
    expect(
      screen.getByText('Acme renewal moved to Won. Close date set to 2026/12/15.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Acme Corp is now a customer.')).toBeInTheDocument();
  });

  test('saving a deal already won does not announce the move again', async () => {
    const won = deal({ stage: 'won', probability: 100 });
    const { user, drawer } = await editDeal(won, {
      'PUT /deals/:id': { ...won, new_customer: null },
    });
    await user.click(within(drawer).getByRole('button', { name: 'Save deal' }));
    expect(await screen.findByText('Acme renewal saved')).toBeInTheDocument();
    expect(screen.queryByText(/moved to Won/)).not.toBeInTheDocument();
  });

  test('a server error on the amount shows under Value', async () => {
    const { user, drawer } = await editDeal(deal(), {
      'PUT /deals/:id': reply(422, { errors: { value_cents: 'invalid_amount' } }),
    });
    await user.click(within(drawer).getByRole('button', { name: 'Save deal' }));
    await waitFor(() =>
      expect(within(drawer).getByLabelText(/Value/)).toHaveAccessibleDescription(
        'Enter an amount like 12,500 or 12,500.50.',
      ),
    );
  });

  test('a server error on a field the form does not show becomes a toast', async () => {
    const { user, drawer } = await editDeal(deal(), {
      'PUT /deals/:id': reply(422, { errors: { today: 'future_close_date' } }),
    });
    await user.click(within(drawer).getByRole('button', { name: 'Save deal' }));
    expect(
      await screen.findByText("A won or lost deal can't close after today."),
    ).toBeInTheDocument();
  });

  test('without the stages from the server, the form cannot be filled in', async () => {
    const { user } = renderApp('/deals', { ...routes, 'GET /meta': reply(500) });
    await user.click(await screen.findByRole('button', { name: 'New deal' }));
    const drawer = await screen.findByRole('dialog', { name: 'New deal' });
    expect(await within(drawer).findByRole('alert')).toHaveTextContent(
      'This page could not be loaded.',
    );
    expect(within(drawer).getByRole('button', { name: 'Save deal' })).toBeDisabled();
    await user.click(within(drawer).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
