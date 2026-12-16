import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DealForm } from './DealForm';
import { keys } from '../lib/api';
import type { Contact, Deal, Organization } from '../lib/types';

const organization = (id: number, name: string) => ({ id, name, industry: 'Software' }) as Organization;
const contact = (id: number, name: string, organization_id: number | null, organization_name: string | null) =>
  ({ id, name, organization_id, organization_name, job_title: 'Buyer', status: 'lead' }) as Contact;

function setup(record?: Deal) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(keys.organizations, [organization(1, 'Acme Corp'), organization(2, 'Beta Ltd')]);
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
  client.setQueryData(keys.contacts, [contact(10, 'Jane Doe', 2, 'Beta Ltd'), contact(11, 'Solo Sam', null, null)]);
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
    id: 5, name: 'Deal', stage: 'proposal', probability: 55, value_cents: 100000, close_date: null,
    organization_id: null, organization_name: null, contact_id: null, contact_name: null,
  } as Deal);
  const probability = screen.getByLabelText('Probability');
  expect(probability).toHaveValue('55');
  await userEvent.selectOptions(screen.getByLabelText('Stage'), 'negotiation');
  expect(probability).toHaveValue('70');
  await userEvent.selectOptions(screen.getByLabelText('Stage'), 'proposal');
  expect(probability).toHaveValue('55');
});
