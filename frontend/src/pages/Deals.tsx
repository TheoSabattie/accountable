import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { Plus } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { DataTable, type ColumnDef } from '../components/DataTable';
import { LatePill, StagePill } from '../components/Pills';
import { useForms } from '../forms/FormsProvider';
import { useDeals } from '../lib/api';
import { isOpen } from '../lib/deals';
import { formatDate, formatMoney, formatPercent } from '../lib/format';
import { STAGES, type Deal } from '../lib/types';
import { t, tn } from '../i18n';
import { PageState } from './PageState';

/** Default order: open deals first, then by close date, soonest first. */
export function defaultDealOrder(a: Deal, b: Deal): number {
  const open = Number(isOpen(b.stage)) - Number(isOpen(a.stage));
  if (open) return open;
  if (a.close_date !== b.close_date) {
    if (!a.close_date) return 1;
    if (!b.close_date) return -1;
    return a.close_date < b.close_date ? -1 : 1;
  }
  return a.name.localeCompare(b.name);
}

export function CloseDate({ deal }: { deal: Pick<Deal, 'close_date' | 'is_late'> }) {
  if (!deal.close_date) return <span className="muted">{t('common.noDate')}</span>;
  return (
    <span className="date-cell">
      <span className={`mono${deal.is_late ? ' late-text' : ''}`}>
        {formatDate(deal.close_date)}
      </span>
      {deal.is_late && <LatePill />}
    </span>
  );
}

export function Deals() {
  const deals = useDeals();
  const { openForm, confirmDelete } = useForms();
  const navigate = useNavigate();

  const columns = useMemo<ColumnDef<Deal, unknown>[]>(
    () => [
      {
        id: 'name',
        header: t('field.name'),
        accessorKey: 'name',
        cell: ({ row }) => (
          <Link className="cell-name" to={`/deals/${row.original.id}`}>
            {row.original.name}
          </Link>
        ),
      },
      {
        id: 'organization',
        header: t('field.organization'),
        accessorFn: (d) => d.organization_name ?? undefined,
        cell: ({ row }) =>
          row.original.organization_id ? (
            <Link to={`/organizations/${row.original.organization_id}`}>
              {row.original.organization_name}
            </Link>
          ) : null,
      },
      {
        id: 'contact',
        header: t('field.mainContact'),
        accessorFn: (d) => d.contact_name ?? undefined,
        cell: ({ row }) =>
          row.original.contact_id ? (
            <Link to={`/contacts/${row.original.contact_id}`}>{row.original.contact_name}</Link>
          ) : null,
      },
      {
        id: 'stage',
        header: t('field.stage'),
        accessorFn: (d) => STAGES.indexOf(d.stage),
        cell: ({ row }) => <StagePill stage={row.original.stage} />,
      },
      {
        id: 'value',
        header: t('field.value'),
        accessorKey: 'value_cents',
        meta: { align: 'right' },
        cell: ({ getValue }) => <span className="mono">{formatMoney(getValue() as number)}</span>,
      },
      {
        id: 'probability',
        header: t('field.probability'),
        accessorKey: 'probability',
        meta: { align: 'right' },
        cell: ({ getValue }) => <span className="mono">{formatPercent(getValue() as number)}</span>,
      },
      {
        id: 'expected',
        header: t('field.expectedRevenue'),
        accessorKey: 'expected_revenue_cents',
        meta: { align: 'right' },
        cell: ({ getValue }) => <span className="mono">{formatMoney(getValue() as number)}</span>,
      },
      {
        id: 'close_date',
        header: t('field.closeDate'),
        accessorFn: (d) => d.close_date ?? undefined,
        cell: ({ row }) => <CloseDate deal={row.original} />,
      },
    ],
    [],
  );

  const sorted = useMemo(() => [...(deals.data ?? [])].sort(defaultDealOrder), [deals.data]);

  const newButton = (
    <button type="button" className="btn btn-primary" onClick={() => openForm({ kind: 'deal' })}>
      <Plus aria-hidden="true" />
      {t('deals.new')}
    </button>
  );

  return (
    <>
      <PageHeader title={t('deals.title')} subtitle={t('deals.subtitle')}>
        {newButton}
      </PageHeader>
      {!deals.data ? (
        <PageState error={deals.error} />
      ) : (
        <DataTable
          data={sorted}
          columns={columns}
          searchText={(d) => `${d.name} ${d.organization_name ?? ''} ${d.contact_name ?? ''}`}
          noun={(n) => tn('deals.noun', n)}
          rowName={(d) => d.name}
          onOpen={(d) => navigate(`/deals/${d.id}`)}
          onEdit={(d) => openForm({ kind: 'deal', record: d })}
          onDelete={(d) => confirmDelete({ kind: 'deal', id: d.id, name: d.name })}
          emptyMessage={t('deals.empty')}
          emptyAction={newButton}
        />
      )}
    </>
  );
}
