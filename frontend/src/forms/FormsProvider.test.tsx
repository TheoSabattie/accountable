import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { closedDealToasts, FormsProvider, useForms } from './FormsProvider';
import { queryClient } from '../lib/api';
import { ToastProvider } from '../components/Toast';
import { fakeApi, type FakeRequest } from '../test/fakeApi';
import { activity, deal, meta, organization } from '../test/fixtures';

function Launcher({ onSaved }: { onSaved: (saved: { id: number }) => void }) {
  const { openForm } = useForms();
  return (
    <>
      <button type="button" onClick={() => openForm({ kind: 'organization' }, { onSaved })}>
        Add organization
      </button>
      <button
        type="button"
        onClick={() =>
          openForm(
            { kind: 'activity', link: { deal: { id: 100, name: 'Acme renewal' } } },
            { onSaved },
          )
        }
      >
        Add note
      </button>
      <button type="button" onClick={() => openForm({ kind: 'activity' })}>
        Add unlinked note
      </button>
    </>
  );
}

function renderLauncher(onSaved = vi.fn()) {
  const requests = fakeApi({
    'GET /meta': meta,
    'GET /organizations': [],
    'POST /organizations': ({ body }: FakeRequest) => organization({ ...(body as object), id: 9 }),
    'POST /activities': activity({ id: 77 }),
  });
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <FormsProvider>
            <Launcher onSaved={onSaved} />
          </FormsProvider>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { requests, onSaved, user: userEvent.setup() };
}

test('a saved record is handed to whoever opened the form', async () => {
  const { user, onSaved } = renderLauncher();
  await user.click(screen.getByRole('button', { name: 'Add organization' }));
  const drawer = screen.getByRole('dialog', { name: 'New organization' });
  await user.type(within(drawer).getByLabelText(/Name/), 'Zeta');
  await user.click(within(drawer).getByRole('button', { name: 'Save organization' }));

  expect(await screen.findByText('Zeta saved')).toBeInTheDocument();
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 9, name: 'Zeta' }));
});

test('a saved activity is handed to whoever opened the form', async () => {
  const { user, onSaved, requests } = renderLauncher();
  await user.click(screen.getByRole('button', { name: 'Add note' }));
  const drawer = screen.getByRole('dialog', { name: 'Log activity' });
  await user.type(within(drawer).getByLabelText(/Description/), 'Demo');
  await user.click(within(drawer).getByRole('button', { name: 'Save activity' }));

  expect(await screen.findByText('Activity saved')).toBeInTheDocument();
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 77 }));
  expect(requests.at(-1)?.body).toMatchObject({ deal_id: 100, contact_id: null });
});

test('an activity opened without links is sent without any', async () => {
  const { user, requests } = renderLauncher();
  await user.click(screen.getByRole('button', { name: 'Add unlinked note' }));
  const drawer = screen.getByRole('dialog', { name: 'Log activity' });
  await user.type(within(drawer).getByLabelText(/Description/), 'Demo');
  await user.click(within(drawer).getByRole('button', { name: 'Save activity' }));

  await screen.findByText('Activity saved');
  expect(requests.at(-1)?.body).toMatchObject({ deal_id: null, contact_id: null });
});

test('outside the provider, opening a form does nothing', async () => {
  render(<Launcher onSaved={() => {}} />);
  await userEvent.click(screen.getByRole('button', { name: 'Add organization' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('a deal closed without a new customer gets only the closing toast', () => {
  expect(closedDealToasts(deal({ stage: 'lost', close_date: '2026-12-15' }))).toEqual([
    'Acme renewal moved to Lost. Close date set to 2026/12/15.',
  ]);
});
