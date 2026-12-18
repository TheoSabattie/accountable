import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { reply } from '../test/fakeApi';
import { activity, activityEntry, dashboard, stageChangeEntry } from '../test/fixtures';
import type { Dashboard } from '../lib/types';

const hero = (fields: Partial<Dashboard['hero']>) => ({ ...dashboard().hero, ...fields });
const noFollowUps = { overdue: [], today: [], next_14_days: [], later: [] };

const panel = (name: string) => screen.getByRole('region', { name });

// jsdom does no layout: give elements a size so recharts draws the charts.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
  vi.stubGlobal('scrollTo', () => {});
});
afterEach(() => vi.restoreAllMocks());

describe('loading and errors', () => {
  test('shows a loading line until the figures arrive', async () => {
    renderApp('/', { 'GET /dashboard': dashboard() });
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });

  test('says the page could not load when the server fails', async () => {
    renderApp('/', { 'GET /dashboard': reply(500) });
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn.t|could not|failed/i);
  });
});

describe('hero', () => {
  test('shows the headline figures and the change on last month', async () => {
    renderApp('/', { 'GET /dashboard': dashboard() });
    expect(await screen.findByTestId('hero-expected')).toHaveTextContent('$6,000');
    expect(screen.getByTestId('hero-expected-sub')).toHaveTextContent(
      'from $12,000 in 1 open deal',
    );
    expect(screen.getByTestId('hero-open')).toHaveTextContent('$12,000');
    expect(screen.getByText('1 open deal')).toBeInTheDocument();
    expect(screen.getByTestId('hero-month')).toHaveTextContent('$5,000');
    expect(screen.getByText('+$2,500')).toBeInTheDocument();
    expect(screen.getByText('on November')).toBeInTheDocument();
    expect(screen.getByTestId('hero-won12')).toHaveTextContent('$40,000');
    expect(screen.getByTestId('hero-winrate')).toHaveTextContent('80%');
    expect(screen.getByText('8 won, 2 lost')).toBeInTheDocument();
    const heroPanel = within(panel('Dashboard'));
    expect(heroPanel.getByText('Tuesday')).toBeInTheDocument();
    expect(heroPanel.getByText('2026/12/15')).toBeInTheDocument();
  });

  test('a drop on last month shows a negative change', async () => {
    renderApp('/', {
      'GET /dashboard': dashboard({
        hero: hero({ won_this_month_cents: 100_000, won_last_month_cents: 400_000 }),
      }),
    });
    expect(await screen.findByText('-$3,000')).toBeInTheDocument();
  });

  test('with no deal closed, the win rate shows a dash', async () => {
    renderApp('/', {
      'GET /dashboard': dashboard({
        hero: hero({ win_rate: null, won_12m_count: 0, lost_12m_count: 0, open_deals: 2 }),
      }),
    });
    expect(await screen.findByTestId('hero-winrate')).toHaveTextContent('–');
    expect(screen.getByText('No deals closed yet')).toBeInTheDocument();
    expect(screen.getByText('2 open deals')).toBeInTheDocument();
  });

  test('a zero win rate is still a rate', async () => {
    renderApp('/', { 'GET /dashboard': dashboard({ hero: hero({ win_rate: 0 }) }) });
    expect(await screen.findByTestId('hero-winrate')).toHaveTextContent('0%');
  });

  test('"New deal" opens the deal form', async () => {
    const { user } = renderApp('/', { 'GET /dashboard': dashboard() });
    await user.click(await screen.findByRole('button', { name: 'New deal' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});

describe('revenue chart', () => {
  test('shows the months, the total and the current month in the tooltip', async () => {
    renderApp('/', { 'GET /dashboard': dashboard() });
    const chart = await screen.findByRole('img', { name: /revenue won each month/ });
    expect(screen.getByText('Each month, 2026/01 to 2026/12')).toBeInTheDocument();
    expect(screen.getByText('from 8 deals')).toBeInTheDocument();
    expect(within(chart).getByText('Jan')).toBeInTheDocument();
    expect(within(chart).getByText('Dec')).toBeInTheDocument();
    // The year shows once, under the first month.
    expect(within(chart).getAllByText('2026')).toHaveLength(1);
    expect(within(chart).getByText('2026/12 · so far')).toBeInTheDocument();
    expect(within(chart).getByText('$12,000')).toBeInTheDocument();
  });

  test('the year shows again under January when the months span two years', async () => {
    const months = Array.from({ length: 12 }, (_, i) => {
      const month = ((i + 6) % 12) + 1;
      const year = i < 6 ? 2025 : 2026;
      return { month: `${year}-${String(month).padStart(2, '0')}`, won_cents: 0, won_count: 0 };
    });
    renderApp('/', { 'GET /dashboard': dashboard({ months }) });
    const chart = await screen.findByRole('img', { name: /revenue won each month/ });
    expect(within(chart).getByText('2025')).toBeInTheDocument();
    expect(within(chart).getByText('2026')).toBeInTheDocument();
  });

  test('with no deal won, the chart gives way to a message', async () => {
    renderApp('/', {
      'GET /dashboard': dashboard({ hero: hero({ won_12m_count: 0, won_12m_cents: 0 }) }),
    });
    expect(await screen.findByText('No deals won in the last 12 months.')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /revenue won each month/ })).not.toBeInTheDocument();
    expect(screen.getByText('from 0 deals')).toBeInTheDocument();
  });

  test('one deal won reads in the singular', async () => {
    renderApp('/', { 'GET /dashboard': dashboard({ hero: hero({ won_12m_count: 1 }) }) });
    expect(await screen.findByText('from 1 deal')).toBeInTheDocument();
  });
});

describe('pipeline by stage', () => {
  test('labels each column with its stage, deal count and amounts', async () => {
    renderApp('/', { 'GET /dashboard': dashboard() });
    const chart = await screen.findByRole('img', { name: /^Bar chart/ });
    expect(within(chart).getByText('New')).toBeInTheDocument();
    expect(within(chart).getByText('1 deal')).toBeInTheDocument();
    expect(within(chart).getByText('4 deals')).toBeInTheDocument();
    // Total value on top, expected revenue on the solid part.
    expect(within(chart).getByText('$40k')).toBeInTheDocument();
    expect(within(chart).getByText('$2.5k')).toBeInTheDocument();
    expect(
      within(panel('Pipeline by stage')).getByRole('link', { name: 'Open board' }),
    ).toHaveAttribute('href', '/pipeline');
  });

  test('a stage with little expected revenue shows its figure above the solid part', async () => {
    renderApp('/', {
      'GET /dashboard': dashboard({
        stages: [
          { stage: 'new', count: 1, value_cents: 1_000_000, expected_cents: 10_000 },
          { stage: 'negotiation', count: 1, value_cents: 1_000_000, expected_cents: 20_000 },
          { stage: 'proposal', count: 1, value_cents: 0, expected_cents: 0 },
        ],
      }),
    });
    const chart = await screen.findByRole('img', { name: /^Bar chart/ });
    expect(within(chart).getByText('$100')).toBeInTheDocument();
    expect(within(chart).getByText('$200')).toBeInTheDocument();
    expect(within(chart).getByText('Proposal')).toBeInTheDocument();
  });

  test('with no open deal, it invites adding one', async () => {
    renderApp('/', {
      'GET /dashboard': dashboard({
        stages: dashboard().stages.map((s) => ({
          ...s,
          count: 0,
          value_cents: 0,
          expected_cents: 0,
        })),
      }),
    });
    expect(
      await screen.findByText('No open deals. Add a deal to see the pipeline here.'),
    ).toBeInTheDocument();
  });
});

describe('funnel', () => {
  test('labels each band with its stage, value and share', async () => {
    renderApp('/', { 'GET /dashboard': dashboard() });
    const funnel = await screen.findByRole('img', { name: /Funnel of the value/ });
    expect(within(funnel).getByText('Negotiation')).toBeInTheDocument();
    expect(within(funnel).getByText('$100,000')).toBeInTheDocument();
    expect(within(funnel).getByText('100%')).toBeInTheDocument();
    expect(within(funnel).getByText('Won')).toBeInTheDocument();
    expect(within(funnel).getByText('20%')).toBeInTheDocument();
    expect(within(panel('Sales funnel')).getByText('20%', { selector: 'b' })).toBeInTheDocument();
    expect(screen.getByText('of the value that entered New was won')).toBeInTheDocument();
  });

  test('a stage without a share leaves the share blank', async () => {
    const funnel = dashboard().funnel.map((step) => ({ ...step, share: null }));
    renderApp('/', { 'GET /dashboard': dashboard({ funnel }) });
    const chart = await screen.findByRole('img', { name: /Funnel of the value/ });
    expect(within(chart).queryByText(/%$/)).not.toBeInTheDocument();
    expect(within(panel('Sales funnel')).getByText('0%', { selector: 'b' })).toBeInTheDocument();
  });

  test('a narrow dark band still shows its value', async () => {
    const funnel = dashboard().funnel.map((step) =>
      step.stage === 'won' ? { ...step, value_cents: 10_000, share: 0.1 } : step,
    );
    renderApp('/', { 'GET /dashboard': dashboard({ funnel }) });
    const chart = await screen.findByRole('img', { name: /Funnel of the value/ });
    expect(within(chart).getByText('$100')).toBeInTheDocument();
  });

  test.each([
    ['no value', dashboard().funnel.map((step) => ({ ...step, value_cents: 0, count: 0 }))],
    ['no stage', []],
  ])('with %s, it says no deal was created', async (_, funnel) => {
    renderApp('/', { 'GET /dashboard': dashboard({ funnel }) });
    expect(await screen.findByText('No deals created in the last 12 months.')).toBeInTheDocument();
  });
});

describe('follow-ups', () => {
  test('groups them by when they are due, with their counts', async () => {
    renderApp('/', { 'GET /dashboard': dashboard() });
    const followUps = within(await screen.findByRole('region', { name: 'Follow-ups' }));
    expect(followUps.getByText('2 to do')).toBeInTheDocument();
    const overdue = followUps.getByRole('group', { name: /Overdue/ });
    expect(within(overdue).getByText(/Send revised quote/)).toBeInTheDocument();
    expect(within(overdue).getByText('2026/12/10')).toBeInTheDocument();
    expect(within(overdue).getByRole('link', { name: 'Acme renewal' })).toHaveAttribute(
      'href',
      '/deals/100',
    );
    expect(followUps.getByRole('group', { name: /Today/ })).toHaveTextContent(
      'Confirm demo agenda',
    );
    expect(followUps.getByRole('group', { name: /Next 14 days/ })).toHaveTextContent('0');
    expect(followUps.queryByRole('button', { name: 'Show later ones' })).not.toBeInTheDocument();
  });

  test('a follow-up on a contact links to the contact, one with no record to nothing', async () => {
    renderApp('/', {
      'GET /dashboard': dashboard({
        follow_ups: {
          ...noFollowUps,
          next_14_days: [
            activity({ id: 1, description: 'Call Jane', deal_id: null, deal_name: null }),
            activity({
              id: 2,
              description: 'Orphan',
              deal_id: null,
              deal_name: null,
              contact_id: null,
              contact_name: null,
            }),
          ],
        },
      }),
    });
    const next = await screen.findByRole('group', { name: /Next 14 days/ });
    expect(within(next).getByRole('link', { name: 'Jane Doe' })).toHaveAttribute(
      'href',
      '/contacts/10',
    );
    expect(within(next).getAllByRole('link')).toHaveLength(1);
  });

  test('later ones show on demand', async () => {
    const { user } = renderApp('/', {
      'GET /dashboard': dashboard({
        follow_ups: {
          ...noFollowUps,
          later: [activity({ id: 3, description: 'Plan next year', follow_up_date: '2027-03-01' })],
        },
      }),
    });
    await user.click(await screen.findByRole('button', { name: 'Show later ones' }));
    expect(screen.getByRole('group', { name: /Later/ })).toHaveTextContent('Plan next year');
    await user.click(screen.getByRole('button', { name: 'Hide later ones' }));
    expect(screen.queryByText('Plan next year')).not.toBeInTheDocument();
  });

  test('with nothing to do, it says so', async () => {
    renderApp('/', { 'GET /dashboard': dashboard({ follow_ups: noFollowUps }) });
    expect(await screen.findByText(/No follow-ups to do/)).toBeInTheDocument();
    expect(screen.getByText('0 to do')).toBeInTheDocument();
  });

  test('ticking one marks it done and says so', async () => {
    const { user, requests } = renderApp('/', {
      'GET /dashboard': dashboard(),
      'PUT /activities/:id': ({ body }: { body: object }) =>
        activity({ id: 1001, ...body, follow_up_date: '2026-12-10' }),
    });
    const box = await screen.findByRole('checkbox', { name: 'Mark “Send revised quote” done' });
    await user.click(box);
    expect(await screen.findByText('Follow-up marked done')).toBeInTheDocument();
    expect(requests).toContainEqual(
      expect.objectContaining({
        method: 'PUT',
        path: '/activities/1001',
        body: { follow_up_done: true },
      }),
    );
  });

  test('if saving fails, it is unticked again and an error shows', async () => {
    const { user } = renderApp('/', {
      'GET /dashboard': dashboard(),
      'PUT /activities/:id': reply(500),
    });
    const box = await screen.findByRole('checkbox', { name: 'Mark “Send revised quote” done' });
    await user.click(box);
    expect(await screen.findByText('The changes were not saved. Try again.')).toBeInTheDocument();
    await waitFor(() => expect(box).not.toBeChecked());
    expect(box).toBeEnabled();
  });
});

describe('recent activity', () => {
  test('lists activities and stage changes with their record', async () => {
    renderApp('/', {
      'GET /dashboard': dashboard({
        recent: [
          activityEntry(),
          stageChangeEntry(),
          activityEntry({ id: 7, description: 'Emailed Jane', type: 'email', deal_id: null }),
          activityEntry({
            id: 8,
            description: 'Loose note',
            type: 'note',
            deal_id: null,
            contact_id: null,
          }),
        ],
      }),
    });
    const recent = within(await screen.findByRole('region', { name: 'Recent activity' }));
    const rows = recent.getAllByRole('row');
    expect(rows).toHaveLength(5);
    expect(rows[1]).toHaveTextContent('Call: Talked through pricing');
    expect(within(rows[1]).getByRole('link', { name: 'Acme renewal' })).toHaveAttribute(
      'href',
      '/deals/100',
    );
    expect(rows[2]).toHaveTextContent('Moved from Qualified to Proposal');
    expect(within(rows[3]).getByRole('link', { name: 'Jane Doe' })).toHaveAttribute(
      'href',
      '/contacts/10',
    );
    expect(within(rows[4]).queryByRole('link')).not.toBeInTheDocument();
  });

  test('with nothing yet, it says so', async () => {
    renderApp('/', { 'GET /dashboard': dashboard({ recent: [] }) });
    expect(await screen.findByText(/Nothing has happened yet/)).toBeInTheDocument();
  });
});
