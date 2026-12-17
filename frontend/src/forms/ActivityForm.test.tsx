import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { ActivityForm } from './ActivityForm';
import { renderApp } from '../test/renderApp';
import { reply, type FakeRequest } from '../test/fakeApi';
import { activity, activityEntry, contact, deal } from '../test/fixtures';

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ActivityForm
          link={{ contact: { id: 1, name: 'Jane Doe' } }}
          onClose={() => {}}
          onSaved={() => {}}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

test('a bad time says so, and correcting it clears the error', async () => {
  setup();
  await userEvent.type(screen.getByLabelText(/Description/), 'Called');
  const time = screen.getByLabelText('Time');
  await userEvent.clear(time);
  await userEvent.type(time, '25:00');
  await userEvent.click(screen.getByRole('button', { name: 'Save activity' }));
  expect(screen.getByText('Enter a time like 14:30.')).toBeInTheDocument();
  expect(screen.queryByText('Enter a date like 2026/12/15.')).not.toBeInTheDocument();

  await userEvent.clear(time);
  expect(screen.queryByText('Enter a time like 14:30.')).not.toBeInTheDocument();
});

describe('logging and editing activities in the app', () => {
  const contactPage = (routes: Record<string, unknown> = {}) =>
    renderApp('/contacts/10', {
      'GET /contacts/10': { ...contact(), deals: [], timeline: [activityEntry()] },
      'POST /activities': ({ body }: FakeRequest) => activity({ ...(body as object), id: 1001 }),
      'PUT /activities/:id': ({ body }: FakeRequest) => activity(body as object),
      ...routes,
    });

  async function logActivity(app: ReturnType<typeof contactPage>) {
    await app.user.click(await screen.findByRole('button', { name: 'Log activity' }));
    return screen.findByRole('dialog', { name: 'Log activity' });
  }

  async function fillWhen(user: UserEvent, drawer: HTMLElement, date: string, time: string) {
    const day = within(drawer).getByLabelText(/When/);
    await user.clear(day);
    if (date) await user.type(day, date);
    const clock = within(drawer).getByLabelText('Time');
    await user.clear(clock);
    if (time) await user.type(clock, time);
  }

  const saves = (requests: FakeRequest[]) =>
    requests.filter((r) => ['POST', 'PUT'].includes(r.method));

  test('a new activity is linked to the contact it was logged from', async () => {
    const app = contactPage();
    const drawer = await logActivity(app);
    expect(within(drawer).getByRole('link', { name: 'Jane Doe' })).toHaveAttribute(
      'href',
      '/contacts/10',
    );
    await app.user.click(within(drawer).getByRole('radio', { name: 'Email' }));
    await app.user.type(within(drawer).getByLabelText(/Description/), ' Sent the quote ');
    await fillWhen(app.user, drawer, '2026/12/09', '8:15');
    await app.user.click(within(drawer).getByRole('button', { name: 'Save activity' }));

    expect(await screen.findByText('Activity saved')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(saves(app.requests)).toEqual([
      expect.objectContaining({
        method: 'POST',
        body: {
          type: 'email',
          description: 'Sent the quote',
          occurred_at: new Date(2026, 11, 9, 8, 15).toISOString(),
          follow_up_date: null,
          follow_up_done: false,
          contact_id: 10,
          deal_id: null,
        },
      }),
    ]);
  });

  test('a follow-up date can be marked done, and is sent with the activity', async () => {
    const app = contactPage();
    const drawer = await logActivity(app);
    await app.user.type(within(drawer).getByLabelText(/Description/), 'Call back');
    expect(within(drawer).queryByRole('checkbox', { name: 'Done' })).not.toBeInTheDocument();
    await app.user.type(within(drawer).getByLabelText('Follow-up date'), '2026/12/20');
    await app.user.click(within(drawer).getByRole('checkbox', { name: 'Done' }));
    await app.user.click(within(drawer).getByRole('button', { name: 'Save activity' }));

    await screen.findByText('Activity saved');
    expect(saves(app.requests)[0].body).toMatchObject({
      follow_up_date: '2026-12-20',
      follow_up_done: true,
    });
  });

  test('a missing description, a missing date and a bad follow-up date are flagged', async () => {
    const app = contactPage();
    const drawer = await logActivity(app);
    await fillWhen(app.user, drawer, '', '10:00');
    await app.user.type(within(drawer).getByLabelText('Follow-up date'), 'soon');
    await app.user.click(within(drawer).getByRole('button', { name: 'Save activity' }));

    expect(within(drawer).getByLabelText(/Description/)).toHaveAccessibleDescription('Required');
    expect(within(drawer).getByLabelText(/When/)).toHaveAccessibleDescription('Required');
    expect(within(drawer).getByLabelText('Follow-up date')).toHaveAccessibleDescription(
      'Enter a date like 2026/12/15.',
    );
    expect(saves(app.requests)).toHaveLength(0);

    await app.user.type(within(drawer).getByLabelText(/When/), '2026/13/45');
    await app.user.click(within(drawer).getByRole('button', { name: 'Save activity' }));
    expect(within(drawer).getByLabelText(/When/)).toHaveAccessibleDescription(
      'Enter a date like 2026/12/15.',
    );
  });

  test('editing an activity keeps its links and sends only its own fields', async () => {
    const app = contactPage();
    await app.user.click(await screen.findByRole('button', { name: 'More actions' }));
    await app.user.click(screen.getByRole('menuitem', { name: 'Edit' }));
    const drawer = await screen.findByRole('dialog', { name: 'Edit activity' });
    expect(within(drawer).getByRole('link', { name: 'Acme renewal' })).toHaveAttribute(
      'href',
      '/deals/100',
    );
    expect(within(drawer).getByRole('link', { name: 'Jane Doe' })).toBeInTheDocument();
    expect(within(drawer).getByRole('radio', { name: 'Call' })).toBeChecked();
    await app.user.type(within(drawer).getByLabelText(/Description/), ' again');
    await app.user.click(within(drawer).getByRole('button', { name: 'Save activity' }));

    await screen.findByText('Activity saved');
    const [save] = saves(app.requests);
    expect(save).toMatchObject({ method: 'PUT', path: '/activities/1000' });
    expect(save.body).toMatchObject({ description: 'Talked through pricing again' });
    expect(save.body).not.toHaveProperty('contact_id');
  });

  test('logged from a deal, the activity is linked to the deal and its contact', async () => {
    const { user, requests } = renderApp('/deals/100', {
      'GET /deals/100': { ...deal(), timeline: [] },
      'POST /activities': ({ body }: FakeRequest) => activity(body as object),
    });
    await user.click(await screen.findByRole('button', { name: 'Log activity' }));
    const drawer = await screen.findByRole('dialog', { name: 'Log activity' });
    expect(within(drawer).getByRole('link', { name: 'Acme renewal' })).toBeInTheDocument();
    await user.type(within(drawer).getByLabelText(/Description/), 'Demo');
    await user.click(within(drawer).getByRole('button', { name: 'Save activity' }));

    await screen.findByText('Activity saved');
    expect(saves(requests)[0].body).toMatchObject({ deal_id: 100, contact_id: 10 });
  });

  test('a server error on the date shows under it until the time changes', async () => {
    const app = contactPage({
      'POST /activities': reply(422, { errors: { occurred_at: 'invalid_date' } }),
    });
    const drawer = await logActivity(app);
    await app.user.type(within(drawer).getByLabelText(/Description/), 'Note');
    await app.user.click(within(drawer).getByRole('button', { name: 'Save activity' }));
    await waitFor(() =>
      expect(within(drawer).getByLabelText(/When/)).toHaveAccessibleDescription(
        'Enter a date like 2026/12/15.',
      ),
    );
    await app.user.type(within(drawer).getByLabelText('Time'), '0');
    expect(within(drawer).getByLabelText(/When/)).not.toHaveAccessibleDescription();
  });

  test('a server error on a field the form does not show becomes a toast', async () => {
    const app = contactPage({
      'POST /activities': reply(422, { errors: { contact_id: 'missing_link' } }),
    });
    const drawer = await logActivity(app);
    await app.user.type(within(drawer).getByLabelText(/Description/), 'Note');
    await app.user.click(within(drawer).getByRole('button', { name: 'Save activity' }));
    expect(await screen.findByText('An activity needs a contact or a deal.')).toBeInTheDocument();
  });
});
