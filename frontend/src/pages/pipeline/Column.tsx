import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { CardBody, DealCard } from './DealCard';
import { closedInWindow, isOpen, totals } from '../../lib/deals';
import { formatMoney } from '../../lib/format';
import type { Deal, Stage } from '../../lib/types';
import { stageLabel, t } from '../../i18n';

type Props = {
  stage: Stage;
  /** Every deal in the column, for its figures. */
  all: Deal[];
  /** The cards shown, in order: search and collapse applied. */
  shown: Deal[];
  hidden: { count: number; value: number } | null;
  expanded: boolean;
  onToggle: () => void;
  onAdd: () => void;
  /** The card being dragged out of this column, shown faded where it was. */
  ghost: { deal: Deal; index: number } | null;
  today: string;
};

export function Column({
  stage,
  all,
  shown,
  hidden,
  expanded,
  onToggle,
  onAdd,
  ghost,
  today,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: `column:${stage}`, data: { stage } });
  const open = isOpen(stage);
  const figures = open ? totals(all) : totals(closedInWindow(all, today));
  const share = open ? (figures.value ? (100 * figures.expected) / figures.value : 0) : 100;

  const cards = shown.map((deal) => <DealCard key={deal.id} deal={deal} column={stage} />);
  if (ghost)
    cards.splice(
      ghost.index,
      0,
      <CardBody key="ghost" deal={ghost.deal} variant="ghost" aria-hidden="true" />,
    );

  return (
    <section
      className={`column${open ? '' : ' closed'}${isOver ? ' over' : ''}`}
      aria-label={t('pipeline.columnLabel', { stage: stageLabel(stage), count: all.length })}
      data-stage={stage}
    >
      <header className="column-head">
        <div className="column-title">
          <span className={`column-dot bg-${stage}`} aria-hidden="true" />
          <h2>{stageLabel(stage)}</h2>
          {/* Won and Lost: the count of the same last 12 months as their total. */}
          <span className="column-count mono" data-testid={`count-${stage}`}>
            {figures.count}
          </span>
          <button
            type="button"
            className="column-add"
            aria-label={t('pipeline.addTo', { stage: stageLabel(stage) })}
            onClick={onAdd}
          >
            <Plus aria-hidden="true" />
          </button>
        </div>
        <div className="column-figures">
          <span className="column-total mono" data-testid={`total-${stage}`}>
            {formatMoney(figures.value)}
          </span>
          <span className="column-expected mono" data-testid={`expected-${stage}`}>
            {open
              ? t('pipeline.expectedShort', { amount: formatMoney(figures.expected) })
              : t('pipeline.last12')}
          </span>
        </div>
        <div className="column-bar" aria-hidden="true">
          <i className={`bg-${stage}`} style={{ width: `${share}%` }} />
        </div>
      </header>
      <SortableContext
        id={stage}
        items={shown.map((d) => d.id)}
        strategy={verticalListSortingStrategy}
      >
        <div ref={setNodeRef} className="column-cards">
          {cards}
          {cards.length === 0 && <p className="column-empty">{t('pipeline.emptyColumn')}</p>}
        </div>
      </SortableContext>
      {(hidden || expanded) && (
        <button type="button" className="column-more" onClick={onToggle}>
          {expanded ? (
            t('pipeline.showFewer')
          ) : (
            <>
              {t('pipeline.showMore', { count: hidden!.count, amount: formatMoney(hidden!.value) })}
            </>
          )}
        </button>
      )}
    </section>
  );
}
