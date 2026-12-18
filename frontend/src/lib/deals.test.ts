import {
  applyMove,
  boardSummary,
  closedInWindow,
  columns,
  expectedRevenue,
  isLate,
  totals,
  usualProbabilities,
  visibleToRealIndex,
  windowStart,
} from './deals';
import type { Deal, Meta, Stage } from './types';

const TODAY = '2026-12-15';
// What GET /api/meta serves.
const META = {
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
  today: TODAY,
} as Meta;
const PROBABILITIES = usualProbabilities(META);

test('usual probabilities come from the backend meta', () => {
  expect(PROBABILITIES).toEqual({
    new: 5,
    qualified: 20,
    proposal: 40,
    negotiation: 70,
    won: 100,
    lost: 0,
  });
});
let nextId = 1;

function deal(stage: Stage, position: number, extra: Partial<Deal> = {}): Deal {
  const value = extra.value_cents ?? 100_000;
  const probability =
    extra.probability ??
    { new: 5, qualified: 20, proposal: 40, negotiation: 70, won: 100, lost: 0 }[stage];
  return {
    id: nextId++,
    name: `Deal ${nextId}`,
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    stage,
    value_cents: value,
    probability,
    close_date: null,
    position,
    expected_revenue_cents: expectedRevenue(value, probability),
    is_late: false,
    created_at: '',
    updated_at: '',
    ...extra,
  };
}

const ids = (list: Deal[]) => list.map((d) => d.id);

describe('isLate (same cases as the backend)', () => {
  test.each([
    ['new', '2026-12-14', true],
    ['negotiation', '2025-01-01', true],
    ['proposal', '2026-12-15', false],
    ['proposal', '2027-01-01', false],
    ['qualified', null, false],
    ['won', '2026-01-01', false],
    ['lost', '2026-01-01', false],
  ] as const)('%s closing %s → %s', (stage, close_date, late) => {
    expect(isLate({ stage, close_date }, TODAY)).toBe(late);
  });
});

describe('totals', () => {
  test('expected revenue rounds to the nearest cent', () => {
    expect(expectedRevenue(1_250_000, 40)).toBe(500_000);
    expect(expectedRevenue(999, 5)).toBe(50);
  });

  test('column totals', () => {
    const list = [
      deal('new', 0, { value_cents: 100_00 }),
      deal('new', 1, { value_cents: 300_00, probability: 50 }),
    ];
    expect(totals(list)).toEqual({ count: 2, value: 400_00, expected: 5_00 + 150_00 });
  });

  test('board summary counts only open deals', () => {
    const list = [
      deal('new', 0, { value_cents: 100_00 }),
      deal('proposal', 0, { value_cents: 300_00, close_date: '2026-12-01' }),
      deal('won', 0, { value_cents: 999_00 }),
      deal('lost', 0, { value_cents: 999_00 }),
    ];
    const summary = boardSummary(list, TODAY);
    expect(summary.count).toBe(2);
    expect(summary.value).toBe(400_00);
    expect(summary.expected).toBe(5_00 + 120_00);
    expect(summary.late).toBe(1);
    expect(summary.byStage.map((s) => s.share)).toEqual([25, 0, 75, 0]);
    expect(summary.expectedShare).toBe(31);
  });

  test('closed deals in the 12-month window', () => {
    expect(windowStart('2026-12-15')).toBe('2026-01-01');
    expect(windowStart('2027-01-01')).toBe('2026-02-01');
    const list = [
      deal('won', 0, { close_date: '2025-12-31' }),
      deal('won', 1, { close_date: '2026-01-01' }),
      deal('won', 2, { close_date: '2026-12-15' }),
    ];
    expect(closedInWindow(list, TODAY).map((d) => d.close_date)).toEqual([
      '2026-01-01',
      '2026-12-15',
    ]);
  });
});

describe('optimistic move', () => {
  function board() {
    const list = [
      deal('new', 0),
      deal('new', 1),
      deal('new', 2),
      deal('proposal', 0, { close_date: '2026-12-01' }),
      deal('proposal', 1),
      ...[0, 1, 2, 3, 4, 5, 6].map((p) => deal('won', p, { close_date: '2026-11-01' })),
    ];
    return list;
  }

  test('within a column, down then up', () => {
    const list = board();
    const [a, b, c] = columns(list).new;
    const down = applyMove(list, a.id, 'new', 2, TODAY, PROBABILITIES);
    expect(ids(columns(down).new)).toEqual([b.id, c.id, a.id]);
    const up = applyMove(down, a.id, 'new', 0, TODAY, PROBABILITIES);
    expect(ids(columns(up).new)).toEqual([a.id, b.id, c.id]);
    expect(columns(up).new.map((d) => d.position)).toEqual([0, 1, 2]);
  });

  test('across columns: stage, probability and positions in both columns', () => {
    const list = board();
    const [a, b, c] = columns(list).new;
    const [p, q] = columns(list).proposal;
    const after = applyMove(list, b.id, 'proposal', 1, TODAY, PROBABILITIES);
    expect(ids(columns(after).new)).toEqual([a.id, c.id]);
    expect(ids(columns(after).proposal)).toEqual([p.id, b.id, q.id]);
    const moved = after.find((d) => d.id === b.id)!;
    expect(moved.stage).toBe('proposal');
    expect(moved.probability).toBe(40);
    expect(moved.expected_revenue_cents).toBe(40_000);
    for (const stage of ['new', 'proposal'] as const) {
      expect(columns(after)[stage].map((d) => d.position)).toEqual(
        columns(after)[stage].map((_, i) => i),
      );
    }
  });

  test('to Won: close date today, never late; the board totals follow', () => {
    const list = board();
    const late = columns(list).proposal[0];
    expect(boardSummary(list, TODAY).late).toBe(1);
    const after = applyMove(list, late.id, 'won', 0, TODAY, PROBABILITIES);
    const moved = after.find((d) => d.id === late.id)!;
    expect(moved).toMatchObject({
      stage: 'won',
      probability: 100,
      close_date: TODAY,
      is_late: false,
    });
    expect(boardSummary(after, TODAY).late).toBe(0);
    expect(boardSummary(after, TODAY).count).toBe(boardSummary(list, TODAY).count - 1);
  });

  test('is pure, so the previous board is the rollback', () => {
    const list = board();
    const copy = structuredClone(list);
    applyMove(list, list[0].id, 'lost', 0, TODAY, PROBABILITIES);
    expect(list).toEqual(copy);
  });

  test('visible index to real index in a collapsed Won column', () => {
    const list = board();
    const won = ids(columns(list).won); // 7 deals, 5 shown
    const shown = won.slice(0, 5);
    expect(visibleToRealIndex(won, shown, 0)).toBe(0);
    expect(visibleToRealIndex(won, shown, 3)).toBe(3);
    // Dropped after the last card shown: before the hidden ones.
    expect(visibleToRealIndex(won, shown, 5)).toBe(5);
    const target = visibleToRealIndex(won, shown, 5);
    const dealId = columns(list).new[0].id;
    const after = applyMove(list, dealId, 'won', target, TODAY, PROBABILITIES);
    expect(ids(columns(after).won).indexOf(dealId)).toBe(5);
  });

  test('visible index to real index with cards hidden by the search', () => {
    const column = [10, 11, 12, 13, 14];
    const visible = [11, 14];
    expect(visibleToRealIndex(column, visible, 0)).toBe(1);
    expect(visibleToRealIndex(column, visible, 1)).toBe(4);
    expect(visibleToRealIndex(column, visible, 2)).toBe(5);
    expect(visibleToRealIndex(column, [], 0)).toBe(0);
  });

  test('Won and Lost keep the board order, like the open columns', () => {
    const dates = ['2026-01-10', '2026-12-14', '2026-06-01'];
    const list = dates.map((close_date, p) => deal('won', p, { close_date }));
    expect(columns(list).won.map((d) => d.close_date)).toEqual(dates);
  });
});
