import { screen, within } from '@testing-library/react';
import { renderApp } from '../test/renderApp';
import { reply, type FakeRequest } from '../test/fakeApi';
import { deal } from '../test/fixtures';
import { STAGES, type Deal, type Stage } from '../lib/types';

const TODAY = '2026-12-15';

// jsdom has no layout: columns side by side, cards stacked in each column, and
// the drag overlay where dnd-kit places it. Enough for the keyboard sensor.
function stubLayout() {
  const box = (left: number, top: number, width: number, height: number) =>
    ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const el = this as HTMLElement;
    // dnd-kit measures the overlay's first child; the overlay holds the position.
    const overlay = [el, el.parentElement].find((e) => e?.style?.position === 'fixed');
    if (overlay) {
      const { style } = overlay;
      const [x = 0, y = 0] = (style.transform.match(/-?[\d.]+(?=px)/g) ?? []).map(Number);
      return box(
        parseFloat(style.left) + x,
        parseFloat(style.top) + y,
        parseFloat(style.width),
        parseFloat(style.height),
      );
    }
    const section = el.closest<HTMLElement>('section[data-stage]');
    if (!section) return box(0, 0, 0, 0);
    const left = STAGES.indexOf(section.dataset.stage as Stage) * 300;
    if (el === section) return box(left, 0, 280, 2000);
    // A column's list is as tall as its cards, as it is in the browser.
    if (el.classList.contains('column-cards'))
      return box(left, 100, 280, Math.max(el.children.length, 1) * 80);
    const list = el.parentElement;
    if (list?.classList.contains('column-cards')) {
      const index = [...list.children].indexOf(el);
      return box(left, 100 + index * 80, 280, 70);
    }
    return box(left, 0, 0, 0);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T12:00:00`));
  stubLayout();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const column = (stage: string) =>
  within(screen.getByRole('region', { name: new RegExp(`^${stage}, \\d+$`) }));
/** The names of the cards a column shows, top to bottom. */
const cardNames = (stage: string) =>
  column(stage)
    .queryAllByRole('button', { name: /, \$/ })
    .map((card) => card.getAttribute('aria-label')!.split(',')[0]);
const moves = (requests: FakeRequest[]) =>
  requests.filter((r) => r.method === 'POST').map((r) => ({ path: r.path, body: r.body }));

const board = (): Deal[] => [
  deal({
    id: 1,
    name: 'Delta pilot',
    stage: 'new',
    position: 0,
    value_cents: 500_000,
    probability: 10,
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    close_date: null,
  }),
  deal({ id: 2, name: 'Acme renewal', stage: 'proposal', position: 0 }),
  deal({
    id: 3,
    name: 'Bluepeak app',
    stage: 'proposal',
    position: 1,
    organization_name: 'Bluepeak',
    contact_name: 'Felix Stone',
  }),
  deal({
    id: 4,
    name: 'Cobalt rollout',
    stage: 'negotiation',
    position: 0,
    close_date: '2026-12-01',
    is_late: true,
  }),
];

/** Won deals closed this year, and one closed too long ago to count. */
const wonDeals = (count: number): Deal[] => [
  ...Array.from({ length: count }, (_, i) =>
    deal({
      id: 200 + i,
      name: `Won ${i + 1}`,
      stage: 'won',
      position: i,
      value_cents: 100_000,
      probability: 100,
      close_date: '2026-06-01',
    }),
  ),
  deal({
    id: 299,
    name: 'Old win',
    stage: 'won',
    position: count,
    value_cents: 100_000,
    probability: 100,
    close_date: '2024-06-01',
  }),
];

/**
 * A backend that keeps the board: a move puts the deal at that index of its
 * new column, and the next `GET /deals` shows it there.
 */
function pipelineBackend(deals: Deal[], newCustomer: { id: number; name: string } | null = null) {
  let current = deals;
  return {
    'GET /deals': () => current,
    'POST /deals/:id/move': ({ params, body }: FakeRequest) => {
      const { stage, index } = body as { stage: Stage; index: number };
      const moving = { ...current.find((d) => d.id === Number(params.id))!, stage };
      const others = current.filter((d) => d.id !== moving.id);
      const target = others
        .filter((d) => d.stage === stage)
        .sort((a, b) => a.position - b.position);
      target.splice(index, 0, moving);
      const placed = target.map((d, position) => ({ ...d, position }));
      current = [...others.filter((d) => d.stage !== stage), ...placed];
      return { deals: placed, new_customer: newCustomer };
    },
  };
}

async function pickUp(name: string) {
  const card = await screen.findByRole('button', { name: new RegExp(`^${name}, `) });
  card.focus();
  return card;
}

describe('the board', () => {
  test('shows the open pipeline figures and each column with its cards', async () => {
    renderApp('/pipeline', { 'GET /deals': board() });

    expect(await screen.findByTestId('board-value')).toHaveTextContent('$41,000');
    expect(screen.getByTestId('board-expected')).toHaveTextContent('$18,500');
    expect(screen.getByTestId('board-count')).toHaveTextContent('4');
    expect(screen.getByTestId('board-late')).toHaveTextContent('1');
    expect(cardNames('Proposal')).toEqual(['Acme renewal', 'Bluepeak app']);
    expect(column('Proposal').getByText('exp. $12,000')).toBeVisible();
    expect(column('Qualified').getByText('No deals')).toBeVisible();
    expect(column('Negotiation').getByText('Late')).toBeVisible();
    expect(column('New').getByText('No date')).toBeVisible();
  });

  test('with no deals, every figure is zero and every column empty', async () => {
    renderApp('/pipeline', { 'GET /deals': [] });

    expect(await screen.findByTestId('board-value')).toHaveTextContent('$0');
    expect(screen.getByTestId('board-count')).toHaveTextContent('0');
    expect(screen.getByText('0% expected')).toBeVisible();
    expect(screen.getAllByText('No deals')).toHaveLength(STAGES.length);
  });

  test('says when the deals could not be loaded', async () => {
    renderApp('/pipeline', { 'GET /deals': reply(500, { detail: 'down' }) });

    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Deals by stage' })).not.toBeInTheDocument();
  });

  test('Won counts the last 12 months, shows 5 cards, and opens for the rest', async () => {
    const { user } = renderApp('/pipeline', { 'GET /deals': [...board(), ...wonDeals(7)] });

    await screen.findByRole('region', { name: 'Deals by stage' });
    expect(screen.getByTestId('count-won')).toHaveTextContent('7');
    expect(screen.getByTestId('total-won')).toHaveTextContent('$7,000');
    expect(column('Won').getByText('last 12 months')).toBeVisible();
    expect(cardNames('Won')).toHaveLength(5);

    await user.click(column('Won').getByRole('button', { name: 'Show 3 more · $3,000' }));
    expect(cardNames('Won')).toHaveLength(8);

    await user.click(column('Won').getByRole('button', { name: 'Show fewer' }));
    expect(cardNames('Won')).toHaveLength(5);
  });

  test('the search keeps the cards whose deal, organization or contact matches', async () => {
    const { user } = renderApp('/pipeline', { 'GET /deals': board() });
    const search = await screen.findByRole('searchbox', { name: 'Search deals' });

    await user.type(search, 'bluepeak');
    expect(cardNames('Proposal')).toEqual(['Bluepeak app']);
    expect(cardNames('New')).toEqual([]);

    await user.clear(search);
    await user.type(search, '  FELIX ');
    expect(cardNames('Proposal')).toEqual(['Bluepeak app']);

    await user.clear(search);
    expect(cardNames('Proposal')).toEqual(['Acme renewal', 'Bluepeak app']);
  });

  test('a card opens its deal on a click, and on Enter', async () => {
    const detail = { ...board()[1], timeline: [] };
    const { user } = renderApp('/pipeline', {
      'GET /deals': board(),
      'GET /deals/:id': detail,
    });

    await user.click(await screen.findByRole('button', { name: 'Acme renewal, $12,000' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Acme renewal' })).toBeVisible();

    await user.click(screen.getByRole('link', { name: 'Pipeline' }));
    await pickUp('Acme renewal');
    await user.keyboard('[Enter]');
    expect(await screen.findByRole('heading', { level: 1, name: 'Acme renewal' })).toBeVisible();
  });

  test('New deal opens an empty deal form', async () => {
    const { user } = renderApp('/pipeline', {
      'GET /deals': board(),
      'GET /organizations': [],
      'GET /contacts': [],
    });

    await user.click(await screen.findByRole('button', { name: 'New deal' }));

    const form = await screen.findByRole('dialog', { name: 'New deal' });
    expect(within(form).getByLabelText(/Stage/)).toHaveValue('new');
  });

  test('a column’s + opens the deal form at that stage', async () => {
    const { user } = renderApp('/pipeline', {
      'GET /deals': board(),
      'GET /organizations': [],
      'GET /contacts': [],
    });

    await user.click(await screen.findByRole('button', { name: 'Add a deal to Negotiation' }));

    const form = await screen.findByRole('dialog', { name: 'New deal' });
    expect(within(form).getByLabelText(/Stage/)).toHaveValue('negotiation');
  });
});

describe('moving a card with the keyboard', () => {
  test('to the next column: the board changes at once and the move is saved', async () => {
    const { user, requests } = renderApp('/pipeline', pipelineBackend(board()));

    await pickUp('Acme renewal');
    await user.keyboard('[Space]');
    await user.keyboard('[ArrowRight]');
    expect(screen.getByText('Acme renewal is over Negotiation, position 1.')).toBeInTheDocument();
    await user.keyboard('[Space]');

    // The board changes before the backend answers.
    await expect.poll(() => cardNames('Negotiation')).toEqual(['Acme renewal', 'Cobalt rollout']);
    expect(cardNames('Proposal')).toEqual(['Bluepeak app']);
    expect(moves(requests)).toEqual([
      { path: '/deals/2/move', body: { stage: 'negotiation', index: 0, today: TODAY } },
    ]);
    // Only a closed stage earns a toast.
    expect(screen.queryByText(/moved to/)).not.toBeInTheDocument();
  });

  test('within a column: it lands below the next card', async () => {
    const { user, requests } = renderApp('/pipeline', pipelineBackend(board()));

    await pickUp('Acme renewal');
    await user.keyboard('[Space]');
    await user.keyboard('[ArrowDown]');
    await user.keyboard('[Space]');

    await expect.poll(() => cardNames('Proposal')).toEqual(['Bluepeak app', 'Acme renewal']);
    expect(moves(requests)).toEqual([
      { path: '/deals/2/move', body: { stage: 'proposal', index: 1, today: TODAY } },
    ]);
  });

  test('dropped where it was, nothing is sent', async () => {
    const { user, requests } = renderApp('/pipeline', pipelineBackend(board()));

    await pickUp('Acme renewal');
    await user.keyboard('[Space]');
    await user.keyboard('[Space]');

    expect(await screen.findByText(/^Acme renewal dropped in/)).toBeInTheDocument();
    expect(moves(requests)).toEqual([]);
  });

  test('Escape cancels the move', async () => {
    const { user, requests } = renderApp('/pipeline', pipelineBackend(board()));

    await pickUp('Acme renewal');
    await user.keyboard('[Space]');
    await user.keyboard('[ArrowRight]');
    await user.keyboard('[Escape]');

    expect(await screen.findByText('Move of Acme renewal cancelled.')).toBeInTheDocument();
    expect(cardNames('Proposal')).toEqual(['Acme renewal', 'Bluepeak app']);
    expect(moves(requests)).toEqual([]);
  });

  test('to Won: says the deal is closed and who became a customer', async () => {
    const { user } = renderApp('/pipeline', pipelineBackend(board(), { id: 10, name: 'Jane Doe' }));

    await pickUp('Cobalt rollout');
    await user.keyboard('[Space]');
    await user.keyboard('[ArrowRight]');
    await user.keyboard('[Space]');

    await expect.poll(() => cardNames('Won')).toEqual(['Cobalt rollout']);
    expect(
      await screen.findByText('Cobalt rollout moved to Won. Close date set to 2026/12/01.'),
    ).toBeVisible();
    expect(screen.getByText('Jane Doe is now a customer.')).toBeVisible();
  });

  test('below the cards a collapsed Won shows: the column opens so the card stays in sight', async () => {
    const { user, requests } = renderApp(
      '/pipeline',
      pipelineBackend([...board(), ...wonDeals(7)]),
    );

    await pickUp('Cobalt rollout');
    await user.keyboard('[Space]');
    await user.keyboard('[ArrowRight]');
    for (let i = 0; i < 5; i++) await user.keyboard('[ArrowDown]');
    await user.keyboard('[Space]');

    expect(await column('Won').findByRole('button', { name: 'Show fewer' })).toBeVisible();
    expect(cardNames('Won')[5]).toBe('Cobalt rollout');
    expect(moves(requests)).toEqual([
      { path: '/deals/4/move', body: { stage: 'won', index: 5, today: TODAY } },
    ]);
  });

  test('a move that fails goes back, with a toast', async () => {
    const { user } = renderApp('/pipeline', {
      'GET /deals': board(),
      'POST /deals/:id/move': reply(500, { detail: 'down' }),
    });

    await pickUp('Acme renewal');
    await user.keyboard('[Space]');
    await user.keyboard('[ArrowRight]');
    await user.keyboard('[Space]');

    expect(await screen.findByText('The move of Acme renewal was not saved.')).toBeVisible();
    expect(cardNames('Proposal')).toEqual(['Acme renewal', 'Bluepeak app']);
    expect(cardNames('Negotiation')).toEqual(['Cobalt rollout']);
  });
});

describe('moves made one after the other', () => {
  /** A move route that waits for the test to answer each move, in order. */
  function heldMoves(deals: Deal[]) {
    const answers: ((result: unknown) => void)[] = [];
    return {
      answers,
      routes: {
        'GET /deals': () => deals,
        'POST /deals/:id/move': () => new Promise((resolve) => answers.push(resolve)),
      },
    };
  }

  async function moveRight(user: ReturnType<typeof renderApp>['user'], name: string) {
    await pickUp(name);
    await user.keyboard('[Space]');
    await user.keyboard('[ArrowRight]');
    await user.keyboard('[Space]');
  }

  test('are sent in order, the second once the first is answered', async () => {
    const { answers, routes } = heldMoves(board());
    const { user, requests } = renderApp('/pipeline', routes);

    await moveRight(user, 'Acme renewal');
    await moveRight(user, 'Delta pilot');
    await expect.poll(() => cardNames('Qualified')).toEqual(['Delta pilot']);
    expect(cardNames('Negotiation')).toEqual(['Acme renewal', 'Cobalt rollout']);
    expect(cardNames('Qualified')).toEqual(['Delta pilot']);
    expect(moves(requests)).toHaveLength(1);

    // The first answer is stale by now: the second move stays on the board.
    answers[0]({ deals: [deal({ id: 2, stage: 'negotiation' })], new_customer: null });
    await expect.poll(() => moves(requests)).toHaveLength(2);
    expect(cardNames('Qualified')).toEqual(['Delta pilot']);
    answers[1]({
      deals: [deal({ id: 1, name: 'Delta pilot', stage: 'qualified' })],
      new_customer: null,
    });

    expect(moves(requests).map((m) => m.path)).toEqual(['/deals/2/move', '/deals/1/move']);
  });

  test('a failed first move leaves the later one on the board', async () => {
    const { answers, routes } = heldMoves(board());
    const { user, requests } = renderApp('/pipeline', routes);

    await moveRight(user, 'Acme renewal');
    await moveRight(user, 'Delta pilot');
    await expect.poll(() => cardNames('Qualified')).toEqual(['Delta pilot']);
    answers[0](reply(500, { detail: 'down' }));

    expect(await screen.findByText('The move of Acme renewal was not saved.')).toBeVisible();
    expect(cardNames('Qualified')).toEqual(['Delta pilot']);
    await expect.poll(() => moves(requests)).toHaveLength(2);
  });
});
