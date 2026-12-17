import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Plus } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { DataTable, type ColumnDef } from '../components/DataTable';
import { Segmented } from '../components/fields/Segmented';
import { StatusPill } from '../components/Pills';
import { useForms } from '../forms/FormsProvider';
import { useContacts } from '../lib/api';
import { STATUSES, type Contact, type Status } from '../lib/types';
import { t, tn, type MessageKey } from '../i18n';
import { PageState } from './PageState';

type Filter = 'all' | Status;

export function Contacts() {
  const contacts = useContacts();
  const { openForm, confirmDelete } = useForms();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const initial = params.get('status');
  const [filter, setFilter] = useState<Filter>(
    STATUSES.includes(initial as Status) ? (initial as Status) : 'all',
  );

  const changeFilter = (value: Filter) => {
    setFilter(value);
    setParams(value === 'all' ? {} : { status: value }, { replace: true });
  };

  const columns = useMemo<ColumnDef<Contact, unknown>[]>(
    () => [
      {
        id: 'name',
        header: t('field.name'),
        accessorKey: 'name',
        cell: ({ row }) => (
          <Link className="cell-name" to={`/contacts/${row.original.id}`}>
            {row.original.name}
          </Link>
        ),
      },
      {
        id: 'organization',
        header: t('field.organization'),
        accessorFn: (c) => c.organization_name ?? undefined,
        cell: ({ row }) =>
          row.original.organization_id ? (
            <Link to={`/organizations/${row.original.organization_id}`}>
              {row.original.organization_name}
            </Link>
          ) : null,
      },
      { id: 'job_title', header: t('field.jobTitle'), accessorFn: (c) => c.job_title ?? undefined },
      {
        id: 'email',
        header: t('field.email'),
        accessorFn: (c) => c.email ?? undefined,
        cell: ({ row }) =>
          row.original.email ? (
            <a href={`mailto:${row.original.email}`}>{row.original.email}</a>
          ) : null,
      },
      {
        id: 'phone',
        header: t('field.phone'),
        accessorFn: (c) => c.phone ?? undefined,
        cell: ({ getValue }) => <span className="mono small">{getValue() as string}</span>,
      },
      {
        id: 'status',
        header: t('field.status'),
        accessorFn: (c) => STATUSES.indexOf(c.status),
        cell: ({ row }) => <StatusPill status={row.original.status} />,
      },
    ],
    [],
  );

  const all = contacts.data ?? [];
  const shown = filter === 'all' ? all : all.filter((c) => c.status === filter);
  const count = (status: Filter) =>
    status === 'all' ? all.length : all.filter((c) => c.status === status).length;

  const newButton = (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() =>
        openForm({ kind: 'contact', defaults: filter === 'all' ? {} : { status: filter } })
      }
    >
      <Plus aria-hidden="true" />
      {t('contacts.new')}
    </button>
  );

  return (
    <>
      <PageHeader title={t('contacts.title')} subtitle={t('contacts.subtitle')}>
        {newButton}
      </PageHeader>
      {!contacts.data ? (
        <PageState error={contacts.error} />
      ) : (
        <DataTable
          data={shown}
          columns={columns}
          searchText={(c) =>
            `${c.name} ${c.organization_name ?? ''} ${c.job_title ?? ''} ${c.email ?? ''} ${c.phone ?? ''}`
          }
          noun={(n) => tn('contacts.noun', n)}
          rowName={(c) => c.name}
          onOpen={(c) => navigate(`/contacts/${c.id}`)}
          onEdit={(c) => openForm({ kind: 'contact', record: c })}
          onDelete={(c) => confirmDelete({ kind: 'contact', id: c.id, name: c.name })}
          emptyMessage={
            filter === 'all' || all.length === 0 ? t('contacts.empty') : t('contacts.emptyFilter')
          }
          emptyAction={
            filter === 'all' || all.length === 0 ? (
              newButton
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => changeFilter('all')}
              >
                {t('contacts.showAll')}
              </button>
            )
          }
          toolbar={
            <Segmented<Filter>
              bare
              label={t('contacts.filterLabel')}
              value={filter}
              onChange={changeFilter}
              options={(['all', ...STATUSES] as Filter[]).map((value) => ({
                value,
                label: t(`contacts.filter.${value}` as MessageKey),
                count: count(value),
              }))}
            />
          }
        />
      )}
    </>
  );
}
