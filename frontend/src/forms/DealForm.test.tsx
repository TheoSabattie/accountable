import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DealForm } from './DealForm';
import { keys } from '../lib/api';
import type { Contact, Organization } from '../lib/types';

const organization = (id: number, name: string) => ({ id, name, industry: 'Software' }) as Organization;
const contact = (id: number, name: string, organization_id: number | null, organization_name: string | null) =>
  ({ id, name, organization_id, organization_name, job_title: 'Buyer', status: 'lead' }) as Contact;

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(keys.organizations, [organization(1, 'Acme Corp'), organization(2, 'Beta Ltd')]);
  client.setQueryData(keys.contacts, [contact(10, 'Jane Doe', 2, 'Beta Ltd'), contact(11, 'Solo Sam', null, null)]);
  render(
    <QueryClientProvider client={client}>
      <DealForm onClose={() => {}} onSaved={() => {}} />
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
