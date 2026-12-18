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
  expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'ascending');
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
