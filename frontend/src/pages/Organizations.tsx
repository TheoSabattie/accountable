import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { Plus } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { DataTable, type ColumnDef } from '../components/DataTable';
import { useForms } from '../forms/FormsProvider';
import { useOrganizations } from '../lib/api';
import { formatMoney } from '../lib/format';
import type { Organization } from '../lib/types';
import { t, tn } from '../i18n';
import { PageState } from './PageState';

export const websiteUrl = (website: string) =>
  /^https?:\/\//i.test(website) ? website : `https://${website}`;

export function Organizations() {
  const organizations = useOrganizations();
  const { openForm, confirmDelete } = useForms();
  const navigate = useNavigate();

  const columns = useMemo<ColumnDef<Organization, unknown>[]>(
    () => [
      {
        id: 'name',
        header: t('field.name'),
        accessorKey: 'name',
        cell: ({ row }) => (
          <Link className="cell-name" to={`/organizations/${row.original.id}`}>
            {row.original.name}
          </Link>
        ),
      },
      { id: 'industry', header: t('field.industry'), accessorFn: (o) => o.industry ?? undefined },
      {
        id: 'website',
        header: t('field.website'),
        accessorFn: (o) => o.website ?? undefined,
        cell: ({ row }) =>
          row.original.website ? (
            <a href={websiteUrl(row.original.website)} target="_blank" rel="noreferrer">
              {row.original.website}
            </a>
          ) : null,
      },
      {
        id: 'contacts',
        header: t('field.contacts'),
        accessorKey: 'contact_count',
        meta: { align: 'right' },
        cell: ({ getValue }) => <span className="mono">{getValue() as number}</span>,
      },
      {
        id: 'open_deals',
        header: t('field.openDeals'),
        accessorKey: 'open_deal_count',
        meta: { align: 'right' },
        cell: ({ getValue }) => <span className="mono">{getValue() as number}</span>,
      },
      {
        id: 'pipeline',
        header: t('field.openPipeline'),
        accessorKey: 'open_pipeline_cents',
        meta: { align: 'right' },
        cell: ({ getValue }) => <span className="mono">{formatMoney(getValue() as number)}</span>,
      },
    ],
    [],
  );

  const newButton = (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() => openForm({ kind: 'organization' })}
    >
      <Plus aria-hidden="true" />
      {t('organizations.new')}
    </button>
  );

  return (
    <>
      <PageHeader title={t('organizations.title')} subtitle={t('organizations.subtitle')}>
        {newButton}
      </PageHeader>
      {!organizations.data ? (
        <PageState error={organizations.error} />
      ) : (
        <DataTable
          data={organizations.data}
          columns={columns}
          searchText={(o) => `${o.name} ${o.industry ?? ''} ${o.website ?? ''}`}
          noun={(n) => tn('organizations.noun', n)}
          rowName={(o) => o.name}
          onOpen={(o) => navigate(`/organizations/${o.id}`)}
          onEdit={(o) => openForm({ kind: 'organization', record: o })}
          onDelete={(o) => confirmDelete({ kind: 'organization', id: o.id, name: o.name })}
          emptyMessage={t('organizations.empty')}
          emptyAction={newButton}
        />
      )}
    </>
  );
}
