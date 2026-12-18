import { forwardRef, type HTMLAttributes } from 'react';
import { useNavigate } from 'react-router';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Avatar, LatePill } from '../../components/Pills';
import { formatDate, formatMoney } from '../../lib/format';
import type { Deal, Stage } from '../../lib/types';
import { t } from '../../i18n';

type CardProps = HTMLAttributes<HTMLDivElement> & {
  deal: Deal;
  variant?: 'overlay' | 'ghost';
};

/** A compact deal card: name, organization, value, close date and contact. */
export const CardBody = forwardRef<HTMLDivElement, CardProps>(function CardBody(
  { deal, variant, className, ...rest },
  ref,
) {
  return (
    <div
      ref={ref}
      className={`card${variant ? ` card-${variant}` : ''}${className ? ` ${className}` : ''}`}
      {...rest}
    >
      <div className="card-line">
        <span className={`card-dot bg-${deal.stage}`} aria-hidden="true" />
        <span className="card-name">{deal.name}</span>
        {deal.is_late && <LatePill />}
      </div>
      <div className="card-org">{deal.organization_name ?? ' '}</div>
      <div className="card-foot">
        <span className="card-value mono">{formatMoney(deal.value_cents)}</span>
        <span className={`card-date mono${deal.is_late ? ' late-text' : ''}`}>
          {deal.close_date ? formatDate(deal.close_date) : t('common.noDate')}
        </span>
        <Avatar name={deal.contact_name} />
      </div>
    </div>
  );
});

/** A card that can be dragged, and opened with a click or the Enter key. */
export function DealCard({ deal, column }: { deal: Deal; column: Stage }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: { stage: deal.stage },
  });
  const style = { transform: CSS.Translate.toString(transform), transition };

  if (isDragging) {
    // Where the card will land.
    return (
      <div
        ref={setNodeRef}
        style={style}
        className={`drop-slot slot-${column}`}
        data-testid="drop-slot"
      >
        {t('pipeline.dropHere')}
      </div>
    );
  }
  return (
    <CardBody
      ref={setNodeRef}
      style={style}
      deal={deal}
      data-deal-id={deal.id}
      {...attributes}
      {...listeners}
      aria-label={t('pipeline.cardLabel', {
        name: deal.name,
        value: formatMoney(deal.value_cents),
      })}
      onClick={() => navigate(`/deals/${deal.id}`)}
      onKeyDown={(event) => {
        listeners?.onKeyDown?.(event);
        if (event.key === 'Enter' && !event.defaultPrevented) navigate(`/deals/${deal.id}`);
      }}
    />
  );
}
