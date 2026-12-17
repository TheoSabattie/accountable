import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { Timeline } from './Timeline';
import { ToastProvider } from './Toast';
import { FormsProvider } from '../forms/FormsProvider';
import { queryClient } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { fakeApi, reply } from '../test/fakeApi';
import { activity, activityEntry, stageChangeEntry, meta } from '../test/fixtures';
import type { TimelineEntry } from '../lib/types';

function setup(entries: TimelineEntry[], routes: Record<string, unknown> = {}, showDeals = false) {
  const requests = fakeApi({
    'GET /meta': meta,
    'GET /contacts': [],
    'GET /deals': [],
    'PUT /activities/:id': ({ body }: { body: object }) => activity(body),
    ...routes,
  });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <FormsProvider>
            <Timeline entries={entries} showDeals={showDeals} />
            <button type="button">elsewhere</button>
          </FormsProvider>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { requests, user };
}

test('an empty timeline says nothing was logged', () => {
  setup([]);
  expect(screen.getByText('Nothing logged yet.')).toBeInTheDocument();
});

test('shows activities with their type and time, and stage changes', () => {
  setup([activityEntry(), stageChangeEntry()]);
  const [first, second] = screen.getAllByRole('listitem');
  expect(first).toHaveTextContent('Call: Talked through pricing');
  expect(within(first).getByText(formatDateTime('2026-12-10T14:30:00Z'))).toBeInTheDocument();
  expect(second).toHaveTextContent('Moved from Qualified to Proposal');
  expect(within(second).getByText(formatDateTime('2026-12-05T09:00:00Z'))).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

test("on a contact's timeline, each entry links to its deal", () => {
  setup([activityEntry(), stageChangeEntry(), activityEntry({ id: 2, deal_id: null })], {}, true);
  const links = screen.getAllByRole('link', { name: 'Acme renewal' });
  expect(links).toHaveLength(2);
  expect(links[0]).toHaveAttribute('href', '/deals/100');
});

describe('follow-ups', () => {
  test('a pending follow-up shows its date and can be marked done', async () => {
    const { user, requests } = setup([activityEntry({ follow_up_date: '2020-01-02' })]);
    expect(screen.getByText('Follow-up 2020/01/02')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark done' }));
    expect(await screen.findByText('Follow-up marked done')).toBeInTheDocument();
    expect(requests).toContainEqual(
      expect.objectContaining({
        method: 'PUT',
        path: '/activities/1000',
        body: { follow_up_done: true },
      }),
    );
  });

  test('if marking done fails, an error shows', async () => {
    const { user } = setup([activityEntry({ follow_up_date: '2999-01-02' })], {
      'PUT /activities/:id': reply(500),
    });
    expect(screen.getByText('Follow-up 2999/01/02')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark done' }));
    expect(await screen.findByText('The changes were not saved. Try again.')).toBeInTheDocument();
  });

  test('a done follow-up says so and has nothing left to mark', () => {
    setup([activityEntry({ follow_up_date: '2020-01-02', follow_up_done: true })]);
    expect(screen.getByText('Follow-up 2020/01/02, done')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark done' })).not.toBeInTheDocument();
  });

  test('an activity without a follow-up shows no chip', () => {
    setup([activityEntry()]);
    expect(screen.queryByText(/Follow-up/)).not.toBeInTheDocument();
  });
});

describe('the activity menu', () => {
  const openMenu = async (user: ReturnType<typeof userEvent.setup>) => {
    const button = screen.getByRole('button', { name: 'More actions' });
    await user.click(button);
    return { button, menu: screen.getByRole('menu') };
  };

  test('opens and closes from its button', async () => {
    const { user } = setup([activityEntry()]);
    const { button } = await openMenu(user);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    await user.click(button);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  test('a click outside closes it, a click inside does not', async () => {
    const { user } = setup([activityEntry()]);
    const { menu } = await openMenu(user);
    await user.pointer({ keys: '[MouseLeft]', target: menu });
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'elsewhere' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  test('Escape closes it, from the button or from the menu', async () => {
    const { user } = setup([activityEntry()]);
    const { button } = await openMenu(user);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await user.click(button);
    screen.getByRole('menuitem', { name: 'Edit' }).focus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  test('other keys leave it open', async () => {
    const { user } = setup([activityEntry()]);
    await openMenu(user);
    await user.keyboard('a');
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  test('Edit opens the activity form', async () => {
    const { user } = setup([activityEntry()]);
    await openMenu(user);
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    const drawer = await screen.findByRole('dialog', { name: 'Edit activity' });
    expect(within(drawer).getByLabelText(/Description/)).toHaveValue('Talked through pricing');
  });

  test('Delete asks to confirm', async () => {
    const { user } = setup([activityEntry()]);
    await openMenu(user);
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    const dialog = await screen.findByRole('dialog', { name: /Delete this call from/ });
    expect(dialog).toHaveTextContent('Talked through pricing');
  });
});
