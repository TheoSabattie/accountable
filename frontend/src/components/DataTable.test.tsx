import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTable, type ColumnDef } from './DataTable';

type Row = { id: number; name: string; city: string; amount: number; date: string | null };

const rows: Row[] = [
  { id: 1, name: 'Bravo', city: 'Paris', amount: 900, date: '2026-12-01' },
  { id: 2, name: 'alpha', city: 'Lyon', amount: 10_000, date: null },
  { id: 3, name: 'Charlie', city: 'Nice', amount: 50, date: '2025-01-15' },
];

const columns: ColumnDef<Row, unknown>[] = [
  { id: 'name', header: 'Name', accessorKey: 'name' },
  { id: 'city', header: 'City', accessorKey: 'city' },
  { id: 'amount', header: 'Amount', accessorKey: 'amount' },
  { id: 'date', header: 'Date', accessorFn: (r) => r.date ?? undefined },
];

function setup() {
  render(
    <DataTable
      data={rows}
      columns={columns}
      searchText={(r) => `${r.name} ${r.city}`}
      noun={(n) => (n === 1 ? 'row' : 'rows')}
      rowName={(r) => r.name}
      onOpen={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
      emptyMessage="Nothing yet"
    />,
  );
}

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[0].textContent);

test('search across the listed columns, case-insensitive, with the count', async () => {
  setup();
  expect(screen.getByText('3 rows')).toBeInTheDocument();
  await userEvent.type(screen.getByRole('searchbox'), 'ALP');
  expect(names()).toEqual(['alpha']);
  expect(screen.getByText('1 of 3 rows')).toBeInTheDocument();
  await userEvent.clear(screen.getByRole('searchbox'));
  await userEvent.type(screen.getByRole('searchbox'), 'nice');
  expect(names()).toEqual(['Charlie']);
  await userEvent.clear(screen.getByRole('searchbox'));
  await userEvent.type(screen.getByRole('searchbox'), 'zzz');
  expect(screen.getByText('Nothing matches “zzz”.')).toBeInTheDocument();
});

test('3-state sort: ascending, descending, back to the default order', async () => {
  setup();
  const header = screen.getByRole('button', { name: 'Name' });
  await userEvent.click(header);
  expect(names()).toEqual(['alpha', 'Bravo', 'Charlie']);
  expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  await userEvent.click(header);
  expect(names()).toEqual(['Charlie', 'Bravo', 'alpha']);
  await userEvent.click(header);
  expect(names()).toEqual(['Bravo', 'alpha', 'Charlie']);
});

test('numbers sort as numbers and dates as dates, empty last', async () => {
  setup();
  await userEvent.click(screen.getByRole('button', { name: 'Amount' }));
  expect(names()).toEqual(['Charlie', 'Bravo', 'alpha']);
  await userEvent.click(screen.getByRole('button', { name: 'Date' }));
  expect(names()).toEqual(['Charlie', 'Bravo', 'alpha']);
});

test('row actions name the record', () => {
  setup();
  expect(screen.getByRole('button', { name: 'Edit Bravo' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Delete Bravo' })).toBeInTheDocument();
});

test('empty values stay last in both directions', async () => {
  setup();
  const header = screen.getByRole('button', { name: 'Date' });
  await userEvent.click(header);
  expect(names()).toEqual(['Charlie', 'Bravo', 'alpha']);
  await userEvent.click(header);
  expect(names()).toEqual(['Bravo', 'Charlie', 'alpha']);
});

function renderTable(props: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) {
  const handlers = { onOpen: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  render(
    <DataTable
      data={rows}
      columns={columns}
      searchText={(r) => r.name}
      noun={(n) => (n === 1 ? 'row' : 'rows')}
      rowName={(r) => r.name}
      emptyMessage="Nothing yet"
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

test('clicking a row opens it, but its buttons and links do their own thing', async () => {
  const linked: ColumnDef<Row, unknown>[] = [
    ...columns,
    {
      id: 'link',
      header: 'Link',
      cell: ({ row }) => <a href="#here">{`go ${row.original.id}`}</a>,
    },
  ];
  const { onOpen, onEdit, onDelete } = renderTable({ columns: linked });
  await userEvent.click(screen.getByText('Paris'));
  expect(onOpen).toHaveBeenCalledWith(rows[0]);

  await userEvent.click(screen.getByRole('button', { name: 'Edit Bravo' }));
  expect(onEdit).toHaveBeenCalledWith(rows[0]);
  await userEvent.click(screen.getByRole('button', { name: 'Delete Charlie' }));
  expect(onDelete).toHaveBeenCalledWith(rows[2]);
  await userEvent.click(screen.getByRole('link', { name: 'go 1' }));
  expect(onOpen).toHaveBeenCalledTimes(1);
});

test('an empty table shows its message and action instead of the table', () => {
  renderTable({ data: [], emptyAction: <button type="button">Add one</button> });
  expect(screen.getByText('Nothing yet')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add one' })).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.getByText('0 rows')).toBeInTheDocument();
});

test('a search with no match can be cleared', async () => {
  renderTable();
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search rows' }), 'zzz');
  expect(screen.getByText('0 of 3 rows')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(screen.getByRole('searchbox')).toHaveValue('');
  expect(names()).toHaveLength(3);
});

test('the count is out of the total given, before outside filters', () => {
  renderTable({ data: rows.slice(0, 2), total: 5 });
  expect(screen.getByText('2 of 5 rows')).toBeInTheDocument();
});

test('right-aligned columns are marked so, and sorted columns say their direction', async () => {
  const aligned: ColumnDef<Row, unknown>[] = columns.map((column) =>
    column.id === 'amount' ? { ...column, meta: { align: 'right' } } : column,
  );
  renderTable({ columns: aligned });
  const header = screen.getByRole('columnheader', { name: 'Amount' });
  expect(header).toHaveClass('right');
  await userEvent.click(screen.getByRole('button', { name: 'Amount' }));
  expect(screen.getByLabelText('sorted ascending')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /Amount/ }));
  expect(screen.getByLabelText('sorted descending')).toBeInTheDocument();
  expect(header).toHaveAttribute('aria-sort', 'descending');
});

test('null and blank values sort last, together', async () => {
  type Item = { id: number; label: string | null };
  const items: Item[] = [
    { id: 1, label: null },
    { id: 2, label: 'b' },
    { id: 3, label: '' },
    { id: 4, label: 'a' },
  ];
  render(
    <DataTable
      data={items}
      columns={[
        { id: 'id', header: 'Id', accessorKey: 'id' },
        { id: 'label', header: 'Label', accessorKey: 'label' },
      ]}
      searchText={(i) => i.label ?? ''}
      noun={() => 'items'}
      rowName={(i) => String(i.id)}
      onOpen={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
      emptyMessage="None"
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Label' }));
  expect(names().slice(0, 2)).toEqual(['4', '2']);
  expect(names().slice(2).sort()).toEqual(['1', '3']);
});
