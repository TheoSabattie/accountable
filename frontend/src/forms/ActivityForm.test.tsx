import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { ActivityForm } from './ActivityForm';

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ActivityForm link={{ contact: { id: 1, name: 'Jane Doe' } }} onClose={() => {}} onSaved={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

test('a bad time says so, and correcting it clears the error', async () => {
  setup();
  await userEvent.type(screen.getByLabelText(/Description/), 'Called');
  const time = screen.getByLabelText('Time');
  await userEvent.clear(time);
  await userEvent.type(time, '25:00');
  await userEvent.click(screen.getByRole('button', { name: 'Save activity' }));
  expect(screen.getByText('Enter a time like 14:30.')).toBeInTheDocument();
  expect(screen.queryByText('Enter a date like 2026/12/15.')).not.toBeInTheDocument();

  await userEvent.clear(time);
  expect(screen.queryByText('Enter a time like 14:30.')).not.toBeInTheDocument();
});
