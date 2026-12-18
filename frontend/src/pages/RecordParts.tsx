import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { LatePill, StagePill } from '../components/Pills';
import { formatDate, formatMoney } from '../lib/format';
import type { Deal } from '../lib/types';
import { t } from '../i18n';

/** Edit and Delete buttons for a record page header. */
export function RecordActions({
  onEdit,
  onDelete,
  deleteLabel,
}: {
  onEdit: () => void;
  onDelete: () => void;
  deleteLabel: string;
}) {
  return (
    <>
      <button type="button" className="btn btn-secondary" onClick={onEdit}>
        <Pencil aria-hidden="true" />
        {t('common.edit')}
      </button>
      <button type="button" className="btn btn-secondary danger-text" onClick={onDelete}>
        <Trash2 aria-hidden="true" />
        {deleteLabel}
      </button>
    </>
  );
}

/** A list of labelled details; empty values are left out. */
export function Details({ items }: { items: { label: string; value: ReactNode }[] }) {
  const shown = items.filter(
    (item) => item.value !== null && item.value !== undefined && item.value !== '',
  );
  return (
    <dl className="details">
      {shown.map((item) => (
        <div key={item.label} className="detail">
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="link-button add-button" onClick={onClick} aria-label={label}>
      <Plus aria-hidden="true" />
      {t('common.add')}
    </button>
  );
}

/** Deals as rows: name, stage, value, close date and the late flag. */
export function DealRows({ deals, empty }: { deals: Deal[]; empty: string }) {
  if (deals.length === 0) return <p className="empty-line">{empty}</p>;
  return (
    <ul className="record-rows">
      {deals.map((deal) => (
        <li key={deal.id}>
          <Link to={`/deals/${deal.id}`} className="record-row">
            <span className="record-row-name">{deal.name}</span>
            <StagePill stage={deal.stage} />
            <span className="mono record-row-value">{formatMoney(deal.value_cents)}</span>
            <span className={`mono record-row-date${deal.is_late ? ' late-text' : ''}`}>
              {deal.close_date ? (
                formatDate(deal.close_date)
              ) : (
                <span className="muted">{t('common.noDate')}</span>
              )}
            </span>
            <span className="record-row-flag">{deal.is_late && <LatePill />}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
