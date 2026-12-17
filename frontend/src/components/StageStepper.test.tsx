import { screen, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { reply, type FakeRequest } from '../test/fakeApi';
import { deal } from '../test/fixtures';

const detail = (fields: Parameters<typeof deal>[0] = {}) => ({ ...deal(fields), timeline: [] });

const moves = (requests: FakeRequest[]) =>
  requests.filter((r) => r.method === 'POST' && r.path === '/deals/100/move');

async function stepper() {
  return within(await screen.findByRole('group', { name: 'Stage' }));
}

test('shows the passed steps, the current one and the end states', async () => {
  renderApp('/deals/100', { 'GET /deals/:id': detail({ stage: 'proposal' }) });

  const steps = await stepper();
  expect(steps.getByRole('button', { name: 'Proposal, current stage' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(steps.getByRole('button', { name: 'Move to New' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  expect(steps.getByRole('button', { name: 'Move to Negotiation' })).toBeVisible();
  expect(steps.getByRole('button', { name: 'Move to Won' })).toBeVisible();
  expect(steps.getByRole('button', { name: 'Move to Lost' })).toBeVisible();
});

test('clicking a step moves the deal there, at the top', async () => {
  const { user, requests } = renderApp('/deals/100', {
    'GET /deals/:id': detail(),
    'POST /deals/:id/move': { deals: [deal({ stage: 'negotiation' })], new_customer: null },
  });

  await user.click((await stepper()).getByRole('button', { name: 'Move to Negotiation' }));

  await expect.poll(() => moves(requests)).toHaveLength(1);
  expect(moves(requests)[0].body).toMatchObject({ stage: 'negotiation', index: 0 });
  // Only a closed stage earns a toast.
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

test('clicking the current stage sends nothing', async () => {
  const { user, requests } = renderApp('/deals/100', { 'GET /deals/:id': detail() });

  await user.click((await stepper()).getByRole('button', { name: 'Proposal, current stage' }));

  expect(moves(requests)).toHaveLength(0);
});

test('closing as Won says so, and names the new customer', async () => {
  const { user } = renderApp('/deals/100', {
    'GET /deals/:id': detail(),
    'POST /deals/:id/move': {
      deals: [deal({ stage: 'won', close_date: '2026-12-15' })],
      new_customer: { id: 10, name: 'Jane Doe' },
    },
  });

  await user.click((await stepper()).getByRole('button', { name: 'Move to Won' }));

  expect(
    await screen.findByText('Acme renewal moved to Won. Close date set to 2026/12/15.'),
  ).toBeVisible();
  expect(screen.getByText('Jane Doe is now a customer.')).toBeVisible();
});

test('closing as Lost says so, with no customer', async () => {
  const { user } = renderApp('/deals/100', {
    'GET /deals/:id': detail(),
    'POST /deals/:id/move': {
      deals: [deal({ stage: 'lost', close_date: '2026-12-15' })],
      new_customer: null,
    },
  });

  await user.click((await stepper()).getByRole('button', { name: 'Move to Lost' }));

  expect(
    await screen.findByText('Acme renewal moved to Lost. Close date set to 2026/12/15.'),
  ).toBeVisible();
  expect(screen.queryByText(/is now a customer/)).not.toBeInTheDocument();
});

test('a move that fails says it was not saved', async () => {
  const { user } = renderApp('/deals/100', {
    'GET /deals/:id': detail(),
    'POST /deals/:id/move': reply(500, { detail: 'boom' }),
  });

  await user.click((await stepper()).getByRole('button', { name: 'Move to Won' }));

  expect(await screen.findByText('The move of Acme renewal was not saved.')).toBeVisible();
});

test('a second click while a move is saving is ignored', async () => {
  let answer: (value: unknown) => void = () => {};
  const { user, requests } = renderApp('/deals/100', {
    'GET /deals/:id': detail(),
    'POST /deals/:id/move': () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  });
  const steps = await stepper();

  await user.click(steps.getByRole('button', { name: 'Move to Negotiation' }));
  await expect.poll(() => moves(requests)).toHaveLength(1);
  await user.click(steps.getByRole('button', { name: 'Move to Won' }));
  answer({ deals: [deal({ stage: 'negotiation' })], new_customer: null });

  await expect.poll(() => requests.filter((r) => r.method === 'GET').length).toBeGreaterThan(2);
  expect(moves(requests)).toHaveLength(1);
});
