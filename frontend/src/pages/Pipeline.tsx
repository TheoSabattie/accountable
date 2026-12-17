import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { closedDealToasts, useForms } from '../forms/FormsProvider';
import { keys, moveDeal, useDeals, useMeta } from '../lib/api';
import { applyMove, isClosed, mergeDeals, usualProbabilities } from '../lib/deals';
import { todayIso } from '../lib/format';
import type { Deal, Stage } from '../lib/types';
import { t } from '../i18n';
import { PageState } from './PageState';
import { Summary } from './pipeline/Summary';
import { Board } from './pipeline/Board';

export function Pipeline() {
  const deals = useDeals();
  const meta = useMeta();
  const client = useQueryClient();
  const toast = useToast();
  const { openForm } = useForms();
  const [search, setSearch] = useState('');
  const today = todayIso();

  // Moves are sent one after the other, in the order they were made, so each
  // index applies to the board the user saw. The board is refetched only once
  // no move is left in flight, so a refetch never undoes a pending move.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const lastMove = useRef(0);

  /** Optimistic move: the board changes at once, and goes back if the save fails. */
  const move = async (deal: Deal, stage: Stage, index: number) => {
    if (!meta.data) return;
    const probabilities = usualProbabilities(meta.data);
    const seq = ++lastMove.current;
    pending.current += 1;
    await client.cancelQueries({ queryKey: keys.deals });
    const previous = client.getQueryData<Deal[]>(keys.deals) ?? [];
    client.setQueryData<Deal[]>(
      keys.deals,
      applyMove(previous, deal.id, stage, index, today, probabilities),
    );
    const request = queue.current.then(() => moveDeal(deal.id, stage, index));
    queue.current = request.catch(() => undefined);
    try {
      const result = await request;
      // A later move already shows on the board: this answer would put its
      // cards back where this move left them. The refetch below settles it.
      if (seq === lastMove.current) {
        client.setQueryData<Deal[]>(keys.deals, (current) =>
          mergeDeals(current ?? [], result.deals),
        );
      }
      const moved = result.deals.find((d) => d.id === deal.id);
      if (moved && stage !== deal.stage && isClosed(stage)) {
        closedDealToasts({ ...moved, new_customer: result.new_customer }).forEach((m) => toast(m));
      }
    } catch {
      // Put the board back at once only when no later move was made on top of
      // it; otherwise the refetch below brings back what the server holds.
      if (seq === lastMove.current) client.setQueryData<Deal[]>(keys.deals, previous);
      toast(t('pipeline.moveFailed', { name: deal.name }), 'error');
    } finally {
      pending.current -= 1;
      if (pending.current === 0) client.invalidateQueries();
    }
  };

  return (
    <>
      <PageHeader title={t('pipeline.title')}>
        <label className="search-box on-page">
          <Search aria-hidden="true" />
          <span className="visually-hidden">{t('pipeline.search')}</span>
          <input
            type="search"
            placeholder={t('pipeline.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => openForm({ kind: 'deal' })}
        >
          <Plus aria-hidden="true" />
          {t('deals.new')}
        </button>
      </PageHeader>
      {!deals.data || !meta.data ? (
        <PageState error={deals.error ?? meta.error} />
      ) : (
        <>
          <Summary deals={deals.data} today={today} />
          <Board
            deals={deals.data}
            search={search}
            today={today}
            onMove={move}
            onAdd={(stage) => openForm({ kind: 'deal', defaults: { stage } })}
          />
        </>
      )}
    </>
  );
}
