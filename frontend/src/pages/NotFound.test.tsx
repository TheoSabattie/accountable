import { screen } from '@testing-library/react';
import { renderApp } from '../test/renderApp';

test('an unknown address says so and leads back to the dashboard', async () => {
  renderApp('/no/such/page');
  expect(
    await screen.findByRole('heading', { level: 1, name: 'This record no longer exists.' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to Dashboard' })).toHaveAttribute('href', '/');
});
