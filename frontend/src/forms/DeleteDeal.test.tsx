import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { DeleteDeal } from './DeleteDeal';

function setup(status: number) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status })),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <DeleteDeal
        id={1}
        name="Website redesign"
        onClose={() => {}}
        onDeleted={() => {}}
        onError={() => {}}
      />
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

test('a failed check of linked records says so, and Delete stays off', async () => {
  setup(500);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'The linked records could not be checked.',
  );
  expect(screen.getByRole('button', { name: 'Delete deal' })).toBeDisabled();
});

test('a deal deleted meanwhile says it no longer exists', async () => {
  setup(404);
  expect(await screen.findByRole('alert')).toHaveTextContent('This record no longer exists.');
});
