import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { closedDealToasts, useForms } from '../forms/FormsProvider';
import { keys, moveDeal, useDeals } from '../lib/api';
import { applyMove, isClosed, mergeDeals } from '../lib/deals';
import { todayIso } from '../lib/format';
import type { Deal, Stage } from '../lib/types';
import { t } from '../i18n';
import { PageState } from './PageState';
import { Summary } from './pipeline/Summary';
import { Board } from './pipeline/Board';

export function Pipeline() {
  const deals = useDeals();
  const client = useQueryClient();
  const toast = useToast();
  const { openForm } = useForms();
  const [search, setSearch] = useState('');
  const today = todayIso();

  /** Optimistic move: the board changes at once, and goes back if the save fails. */
  const move = async (deal: Deal, stage: Stage, index: number) => {
    await client.cancelQueries({ queryKey: keys.deals });
    const previous = client.getQueryData<Deal[]>(keys.deals) ?? [];
    client.setQueryData<Deal[]>(keys.deals, applyMove(previous, deal.id, stage, index, today));
    try {
      const result = await moveDeal(deal.id, stage, index);
      client.setQueryData<Deal[]>(keys.deals, (current) => mergeDeals(current ?? [], result.deals));
      const moved = result.deals.find((d) => d.id === deal.id);
      if (moved && stage !== deal.stage && isClosed(stage)) {
        closedDealToasts({ ...moved, new_customer: result.new_customer }).forEach((m) => toast(m));
      }
    } catch {
      client.setQueryData<Deal[]>(keys.deals, previous);
      toast(t('pipeline.moveFailed', { name: deal.name }), 'error');
    } finally {
      client.invalidateQueries();
    }
  };

  return (
    <>
      <PageHeader title={t('pipeline.title')}>
        <label className="search-box on-page">
          <Search aria-hidden="true" />
          <span className="visually-hidden">{t('pipeline.search')}</span>
          <input type="search" placeholder={t('pipeline.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <button type="button" className="btn btn-primary" onClick={() => openForm({ kind: 'deal' })}>
          <Plus aria-hidden="true" />
          {t('deals.new')}
        </button>
      </PageHeader>
      {!deals.data ? (
        <PageState error={deals.error} />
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
