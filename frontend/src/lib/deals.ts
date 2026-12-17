/**
 * Deal rules the frontend needs to react at once, before the backend answers:
 * late deals, expected revenue, totals and the optimistic pipeline move.
 * They mirror the backend's rules (R4, R5, R2, R8).
 */
import { OPEN_STAGES, STAGES, type Deal, type Meta, type Stage } from './types';

/** Each stage's usual probability (R2), as the backend serves it in `GET /api/meta`. */
export type Probabilities = Record<Stage, number>;

export function usualProbabilities(meta: Meta): Probabilities {
  return Object.fromEntries(meta.stages.map((s) => [s.code, s.probability])) as Probabilities;
}

export const isOpen = (stage: Stage) => OPEN_STAGES.includes(stage);
export const isClosed = (stage: Stage) => !isOpen(stage);

/** R5: open, has a close date, and that date is before today (ISO dates). */
export function isLate(deal: Pick<Deal, 'stage' | 'close_date'>, today: string): boolean {
  return isOpen(deal.stage) && deal.close_date !== null && deal.close_date < today;
}

/** R4: value × probability / 100, rounded to the nearest cent. */
export function expectedRevenue(valueCents: number, probability: number): number {
  return Math.floor((valueCents * probability + 50) / 100);
}

export type Totals = { count: number; value: number; expected: number };

export function totals(deals: Deal[]): Totals {
  return deals.reduce(
    (sum, d) => ({
      count: sum.count + 1,
      value: sum.value + d.value_cents,
      expected: sum.expected + expectedRevenue(d.value_cents, d.probability),
    }),
    { count: 0, value: 0, expected: 0 },
  );
}

/** The first day of the 12-month window ending with this month, as an ISO date. */
export function windowStart(today: string): string {
  let [year, month] = today.split('-').map(Number);
  month -= 11;
  if (month < 1) {
    month += 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

/** Closed deals whose close date falls in the last 12 months. */
export function closedInWindow(deals: Deal[], today: string): Deal[] {
  const start = windowStart(today);
  return deals.filter(
    (d) => d.close_date !== null && d.close_date >= start && d.close_date <= today,
  );
}

export type BoardSummary = Totals & {
  late: number;
  byStage: { stage: Stage; value: number; share: number }[];
  expectedShare: number;
};

/** The figures above the board, over the open deals. */
export function boardSummary(deals: Deal[], today: string): BoardSummary {
  const open = deals.filter((d) => isOpen(d.stage));
  const all = totals(open);
  return {
    ...all,
    late: open.filter((d) => isLate(d, today)).length,
    byStage: OPEN_STAGES.map((stage) => {
      const value = totals(open.filter((d) => d.stage === stage)).value;
      return { stage, value, share: all.value ? Math.round((100 * value) / all.value) : 0 };
    }),
    expectedShare: all.value ? Math.round((100 * all.expected) / all.value) : 0,
  };
}

/** The deals of each stage, in board order (R8): Won and Lost too, so a card stays where it was dropped. */
export function columns(deals: Deal[]): Record<Stage, Deal[]> {
  const result = Object.fromEntries(STAGES.map((s) => [s, [] as Deal[]])) as Record<Stage, Deal[]>;
  for (const deal of deals) result[deal.stage].push(deal);
  for (const stage of STAGES) result[stage].sort((a, b) => a.position - b.position || a.id - b.id);
  return result;
}

/**
 * Turns a drop position among the cards shown into a position in the whole
 * column. Cards can be hidden by the search box or by a collapsed Won or Lost
 * column, so the two differ. Both lists leave out the card being moved.
 */
export function visibleToRealIndex(
  columnIds: number[],
  visibleIds: number[],
  visibleIndex: number,
): number {
  if (visibleIds.length === 0) return 0;
  if (visibleIndex < visibleIds.length) return columnIds.indexOf(visibleIds[visibleIndex]);
  return columnIds.indexOf(visibleIds[visibleIds.length - 1]) + 1;
}

/**
 * The optimistic move: the board as it will be once the backend has applied
 * the move. Pure, so the previous board can be put back if the move fails.
 */
export function applyMove(
  deals: Deal[],
  dealId: number,
  toStage: Stage,
  toIndex: number,
  today: string,
  probabilities: Probabilities,
): Deal[] {
  const moving = deals.find((d) => d.id === dealId);
  if (!moving) return deals;
  const fromStage = moving.stage;
  const changed = fromStage !== toStage;

  let moved: Deal = moving;
  if (changed) {
    const probability = probabilities[toStage];
    const closeDate = isClosed(toStage) ? today : moving.close_date;
    moved = {
      ...moving,
      stage: toStage,
      probability,
      close_date: closeDate,
      expected_revenue_cents: expectedRevenue(moving.value_cents, probability),
    };
    moved.is_late = isLate(moved, today);
  }

  const byStage = columns(deals.filter((d) => d.id !== dealId));
  const target = byStage[toStage];
  target.splice(Math.max(0, Math.min(toIndex, target.length)), 0, moved);

  const positions = new Map<number, { stage: Stage; position: number }>();
  for (const stage of new Set([fromStage, toStage])) {
    byStage[stage].forEach((d, position) => positions.set(d.id, { stage, position }));
  }
  return deals.map((d) => {
    const place = positions.get(d.id);
    if (!place) return d;
    const base = d.id === dealId ? moved : d;
    return base.position === place.position && base.stage === place.stage
      ? base
      : { ...base, position: place.position };
  });
}

/** Replaces deals with the versions the backend returned. */
export function mergeDeals(deals: Deal[], updated: Deal[]): Deal[] {
  const byId = new Map(updated.map((d) => [d.id, d]));
  return deals.map((d) => byId.get(d.id) ?? d);
}
